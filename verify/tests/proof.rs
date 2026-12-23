//! The fixture was made by the JavaScript engine, so these tests also prove that both implementations agree.
use grove_verify::inspect;
use serde_json::{Value, json};

fn proof() -> Value {
    serde_json::from_str(include_str!("proof.json")).unwrap()
}

#[test]
fn accepts_a_real_proof() {
    let r = inspect(&proof()).unwrap();
    assert!(r.ok() && r.batch == Some(true) && r.input == Some(true));
}

#[test]
fn catches_a_changed_answer() {
    let mut f = proof();
    f["output"] = json!("Something else.");
    assert!(!inspect(&f).unwrap().output);
}

#[test]
fn catches_a_changed_receipt() {
    let mut f = proof();
    f["receipt"]["model"] = json!("another-model");
    assert_eq!(inspect(&f).unwrap().batch, Some(false));
}

#[test]
fn input_may_be_left_out() {
    let mut f = proof();
    f["input"] = Value::Null;
    let r = inspect(&f).unwrap();
    assert!(r.ok() && r.input.is_none());
}

#[test]
fn refuses_a_file_that_is_not_a_proof() {
    assert!(inspect(&json!({ "hello": "world" })).is_err());
}
