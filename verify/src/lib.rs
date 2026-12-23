//! Checks a Grove proof file. This is a second, independent implementation of `shared/proof.js`.
//!
//! A proof holds a receipt, the text it speaks for, and the path from the receipt to a Merkle root
//! that a wallet sealed on chain. Offline, we can check that all of these belong together. The chain
//! then says who sealed the root, and when.

use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use sha3::Keccak256;

pub type Hash = [u8; 32];

/// The receipt fields, in the order they are hashed.
const FIELDS: [&str; 10] = [
    "v",
    "id",
    "tool",
    "playbook",
    "playbookVersion",
    "model",
    "edited",
    "input",
    "output",
    "acceptedAt",
];
/// The deployed bytecode of GroveProofs, so a look-alike contract is never believed.
const CONTRACT: &str = include_str!("../../shared/contract.json");

#[derive(Debug)]
pub struct Offline {
    pub leaf: Hash,
    pub output: bool,
    /// `None` when the owner left the input out of the file.
    pub input: Option<bool>,
    /// `None` when the receipt has not been sealed yet.
    pub batch: Option<bool>,
}

impl Offline {
    pub fn ok(&self) -> bool {
        self.output && self.input != Some(false) && self.batch != Some(false)
    }
}

fn keccak(data: &[u8]) -> Hash {
    Keccak256::digest(data).into()
}

fn text<'a>(v: &'a Value, key: &str) -> Result<&'a str, String> {
    v[key].as_str().ok_or_else(|| format!("\"{key}\" is missing"))
}

fn bytes<const N: usize>(s: &str) -> Result<[u8; N], String> {
    let mut out = [0; N];
    hex::decode_to_slice(s.strip_prefix("0x").unwrap_or(s), &mut out).map_err(|e| format!("bad hex value: {e}"))?;
    Ok(out)
}

/// Salted, so a short or guessable text cannot be recovered from its hash.
fn commit(salt: &str, text: &str) -> Hash {
    Sha256::digest(format!("{salt}\n{text}")).into()
}

/// Hashed twice, so an inner tree node can never pass as a receipt.
pub fn leaf(receipt: &Value) -> Hash {
    let fields: Vec<Value> = FIELDS
        .iter()
        .filter(|k| receipt.get(**k).is_some())
        .map(|k| json!([k, receipt[*k]]))
        .collect();
    keccak(&keccak(Value::Array(fields).to_string().as_bytes()))
}

fn pair(a: Hash, b: Hash) -> Hash {
    let (low, high) = if a < b { (a, b) } else { (b, a) };
    keccak(&[low, high].concat())
}

fn path(seal: &Value) -> Result<Vec<Hash>, String> {
    seal["proof"]
        .as_array()
        .ok_or("the seal has no path")?
        .iter()
        .map(|h| bytes(h.as_str().unwrap_or_default()))
        .collect()
}

/// Everything that can be checked without a network.
pub fn inspect(file: &Value) -> Result<Offline, String> {
    let (receipt, salt) = (&file["receipt"], text(file, "salt")?);
    if FIELDS.iter().any(|k| receipt.get(*k).is_none()) {
        return Err("the receipt is incomplete".into());
    }
    let same = |t: &str, key| Ok::<_, String>(commit(salt, t) == bytes(text(receipt, key)?)?);
    let leaf = leaf(receipt);
    Ok(Offline {
        leaf,
        output: same(text(file, "output")?, "output")?,
        input: file["input"].as_str().map(|t| same(t, "input")).transpose()?,
        batch: match &file["seal"] {
            Value::Null => None,
            seal => Some(path(seal)?.into_iter().fold(leaf, pair) == bytes(text(seal, "root")?)?),
        },
    })
}

/// Encodes a call to `sealedAt(address,bytes32,bytes32,bytes32[])`.
fn sealed_at(seal: &Value, leaf: Hash) -> Result<String, String> {
    let word = |n: usize| -> Hash { std::array::from_fn(|i| if i >= 24 { n.to_be_bytes()[i - 24] } else { 0 }) };
    let (by, path) = (bytes::<20>(text(seal, "by")?)?, path(seal)?);
    let mut data = keccak(b"sealedAt(address,bytes32,bytes32,bytes32[])")[..4].to_vec();
    data.extend([0; 12]);
    data.extend(by);
    for w in [bytes(text(seal, "root")?)?, leaf, word(128), word(path.len())]
        .into_iter()
        .chain(path)
    {
        data.extend(w);
    }
    Ok(format!("0x{}", hex::encode(data)))
}

fn rpc(url: &str, method: &str, params: Value) -> Result<String, String> {
    let ask = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params });
    let reply: Value = ureq::post(url)
        .send_json(ask)
        .map_err(|e| e.to_string())?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())?;
    reply["result"]
        .as_str()
        .map(str::to_owned)
        .ok_or_else(|| reply["error"]["message"].as_str().unwrap_or("no answer").to_owned())
}

pub fn default_rpc(chain: u64) -> Option<&'static str> {
    match chain {
        4663 => Some("https://rpc.mainnet.chain.robinhood.com"),
        46630 => Some("https://rpc.testnet.chain.robinhood.com"),
        _ => None,
    }
}

#[derive(Debug, PartialEq)]
pub enum Chain {
    /// Unix time of the seal.
    Sealed(u64),
    NotSealed,
    NotOurContract,
}

/// Asks the chain when this receipt was sealed. An error means the chain could not be read, not that the proof is bad.
pub fn on_chain(url: &str, seal: &Value, leaf: Hash) -> Result<Chain, String> {
    let (at, call) = (text(seal, "contract")?, sealed_at(seal, leaf)?);
    let id = rpc(url, "eth_chainId", json!([]))?;
    if u64::from_str_radix(id.trim_start_matches("0x"), 16).ok() != seal["chain"].as_u64() {
        return Err("that RPC address belongs to another chain".into());
    }
    let ours: Value = serde_json::from_str(CONTRACT).map_err(|e| e.to_string())?;
    if !rpc(url, "eth_getCode", json!([at, "latest"]))?.eq_ignore_ascii_case(text(&ours, "runtime")?) {
        return Ok(Chain::NotOurContract);
    }
    let time = rpc(url, "eth_call", json!([{ "to": at, "data": call }, "latest"]))?;
    match u64::from_str_radix(time.trim_start_matches("0x").trim_start_matches('0'), 16) {
        Ok(t) => Ok(Chain::Sealed(t)),
        Err(_) => Ok(Chain::NotSealed),
    }
}
