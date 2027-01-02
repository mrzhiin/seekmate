use crate::{SITE, parser::MAX_TEXT, positive, valid_category};
use serde_json::{Value, json};

pub struct WriteRequest {
    pub url: String,
    pub payload: Vec<u8>,
    pub csrf: bool,
}

type Request = Result<WriteRequest, &'static str>;

fn post(path: &str, payload: Value) -> Request {
    Ok(WriteRequest {
        url: format!("{SITE}/api/{path}"),
        payload: serde_json::to_vec(&payload).map_err(|_| "Invalid request body")?,
        csrf: path.starts_with("content/"),
    })
}

pub fn check_in(random: bool) -> WriteRequest {
    WriteRequest {
        url: format!("{SITE}/api/attendance?random={random}"),
        payload: Vec::new(),
        csrf: false,
    }
}

pub fn set_collection(id: f64, action: &str) -> Request {
    if !matches!(action, "add" | "remove") {
        return Err("Invalid collection action");
    }
    post(
        "statistics/collection",
        json!({"postId": positive(id)?, "action": action}),
    )
}

pub fn upvote(id: f64) -> Request {
    post(
        "statistics/upvote",
        json!({"commentId": positive(id)?, "action": "add"}),
    )
}

pub fn appreciate(id: f64) -> Request {
    post(
        "statistics/like",
        json!({"commentId": positive(id)?, "action": "add"}),
    )
}

fn text(value: &str, limit: usize) -> Result<&str, &'static str> {
    if value.len() > limit || value.trim().is_empty() {
        return Err("Invalid write text");
    }
    Ok(value)
}

pub fn block_member(name: &str) -> Request {
    post(
        "block-list/add",
        json!({"block_member_name": text(name, MAX_TEXT)?}),
    )
}

pub fn create_comment(id: f64, content: &str) -> Request {
    post(
        "content/new-comment",
        json!({
            "postId": positive(id)?, "content": text(content, 512 << 10)?.trim(), "mode": "new-comment"
        }),
    )
}

pub fn create_post(title: &str, content: &str, category: &str, rank: f64) -> Request {
    if category.is_empty()
        || !valid_category(category)
        || rank.fract() != 0.0
        || !((0.0..=6.0).contains(&rank) || rank == 255.0)
    {
        return Err("Invalid discussion parameters");
    }
    post(
        "content/new-discussion",
        json!({
            "title": text(title, MAX_TEXT)?, "content": text(content, 512 << 10)?,
            "category": category, "rank": rank as u8, "mode": "new-discussion"
        }),
    )
}
