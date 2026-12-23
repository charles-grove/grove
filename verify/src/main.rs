use grove_verify::{Chain, default_rpc, inspect, on_chain};
use std::process::ExitCode;

const USAGE: &str = "Usage: grove-verify <proof.json> [--rpc URL] [--offline]\n\nExit code: 0 valid, 1 not valid, 2 could not be checked.";

fn main() -> ExitCode {
    let (mut file, mut rpc, mut offline, mut args) = (None, None, false, std::env::args().skip(1));
    while let Some(a) = args.next() {
        match a.as_str() {
            "--rpc" => rpc = args.next(),
            "--offline" => offline = true,
            "-h" | "--help" => {
                println!("{USAGE}");
                return ExitCode::SUCCESS;
            }
            _ => file = Some(a),
        }
    }
    match file.ok_or_else(|| USAGE.to_owned()).and_then(|f| check(&f, rpc, offline)) {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => {
            println!("\nThis proof is NOT valid.");
            ExitCode::from(1)
        }
        Err(e) => {
            eprintln!("{e}");
            ExitCode::from(2)
        }
    }
}

fn line(ok: bool, yes: &str, no: &str) {
    println!("{} {}", if ok { "ok  " } else { "FAIL" }, if ok { yes } else { no });
}

fn check(path: &str, rpc: Option<String>, offline: bool) -> Result<bool, String> {
    let raw = std::fs::read_to_string(path).map_err(|e| format!("Cannot read {path}: {e}"))?;
    let file = serde_json::from_str(&raw).map_err(|_| "This is not a Grove proof file.")?;
    let r = inspect(&file).map_err(|e| format!("This is not a Grove proof file: {e}."))?;

    line(
        r.output,
        "The text matches the receipt",
        "The text was changed after the receipt was made",
    );
    if let Some(ok) = r.input {
        line(ok, "The input matches the receipt", "The input was changed");
    }
    if let Some(ok) = r.batch {
        line(
            ok,
            "The receipt belongs to the sealed batch",
            "The receipt does not belong to this batch",
        );
    }
    if !r.ok() {
        return Ok(false);
    }
    if r.batch.is_none() {
        return Err("Not sealed on chain yet, so there is no independent proof of time.".into());
    }
    if offline {
        return Err("The file is consistent. The chain was not asked, so the time and the wallet are not checked.".into());
    }

    let seal = &file["seal"];
    let url = rpc
        .or_else(|| default_rpc(seal["chain"].as_u64()?).map(str::to_owned))
        .ok_or("Unknown chain. Give its address with --rpc.")?;
    match on_chain(&url, seal, r.leaf).map_err(|e| format!("Could not read the chain: {e}."))? {
        Chain::NotOurContract => line(false, "", "That address is not the Grove contract"),
        Chain::NotSealed => line(false, "", "The chain has no record of this seal"),
        Chain::Sealed(at) => {
            line(true, "The address holds the real Grove contract", "");
            println!(
                "ok   Sealed at Unix time {at} by {}\n\nThis proof is valid.",
                seal["by"].as_str().unwrap_or_default()
            );
            return Ok(true);
        }
    }
    Ok(false)
}
