/// Parse a single Hayabusa JSONL output line into a DetectionMsg.
/// Hayabusa DFIR timeline output fields (subset):
///   Timestamp, RuleTitle, Level, Computer, Channel, EventID, Details
use std::collections::HashMap;

use serde_json::Value;
use tracing::debug;

use crate::proto::DetectionMsg;

pub fn parse_jsonl_line(scan_id: &str, line: &str) -> Option<DetectionMsg> {
    let v: Value = serde_json::from_str(line).ok()?;
    let obj = v.as_object()?;

    let timestamp = obj
        .get("Timestamp")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();

    let rule_title = obj
        .get("RuleTitle")
        .and_then(|v| v.as_str())
        .unwrap_or("Unknown Rule")
        .to_string();

    let level = obj
        .get("Level")
        .and_then(|v| v.as_str())
        .unwrap_or("medium")
        .to_string();

    let computer = obj
        .get("Computer")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();

    let event_id = obj
        .get("EventID")
        .map(|v| v.to_string())
        .unwrap_or_default();

    let channel = obj
        .get("Channel")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let details = obj
        .get("Details")
        .map(|v| v.to_string())
        .unwrap_or_default();

    let severity = map_level(&level);
    let message = format!(
        "Hayabusa: {} | EventID:{} | {} | {}",
        rule_title, event_id, computer, details
    );

    debug!("Parsed Hayabusa detection: {} ({})", rule_title, severity);

    let mut context: HashMap<String, Value> = HashMap::new();
    context.insert("rule_title".into(), Value::String(rule_title));
    context.insert("level".into(), Value::String(level));
    context.insert("computer".into(), Value::String(computer));
    context.insert("channel".into(), Value::String(channel));
    context.insert("event_id".into(), Value::String(event_id));
    context.insert("timestamp".into(), Value::String(timestamp.clone()));
    if let Some(mitre) = obj.get("MitreTactics") {
        context.insert("mitre_tactics".into(), mitre.clone());
    }
    if let Some(mitre_tech) = obj.get("MitreTechniques") {
        context.insert("mitre_techniques".into(), mitre_tech.clone());
    }

    let mut detection = DetectionMsg::new(scan_id, "hayabusa", severity, message, Some(context));
    if let Ok(event_time) = chrono::DateTime::parse_from_rfc3339(&timestamp) {
        detection.timestamp = event_time.to_rfc3339();
    }
    Some(detection)
}

/// Map Hayabusa level strings to our severity taxonomy.
fn map_level(level: &str) -> &'static str {
    match level.to_lowercase().as_str() {
        "critical" => "critical",
        "high" => "high",
        "medium" | "med" => "medium",
        _ => "low",
    }
}
