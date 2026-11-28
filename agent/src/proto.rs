use std::collections::HashMap;

use serde::Serialize;
use serde_json::Value;

#[derive(Serialize, Debug)]
pub struct DetectionMsg {
    #[serde(rename = "type")]
    msg_type: &'static str,
    pub scan_id: String,
    pub stage: String,
    pub timestamp: String,
    pub severity: String,
    pub message: String,
    pub context: Option<HashMap<String, Value>>,
}

impl DetectionMsg {
    pub fn new(
        scan_id: &str,
        stage: &str,
        severity: &str,
        message: String,
        context: Option<HashMap<String, Value>>,
    ) -> Self {
        Self {
            msg_type: "detection",
            scan_id: scan_id.into(),
            stage: stage.into(),
            timestamp: chrono::Utc::now().to_rfc3339(),
            severity: severity.into(),
            message: message.chars().take(2048).collect(),
            context,
        }
    }
}
