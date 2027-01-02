pub mod api;
mod parser;
pub mod post;
pub mod writes;
pub use parser::Parser;
use serde::Deserialize;

const SITE: &str = "https://www.nodeseek.com";

pub fn session_url() -> &'static str {
    SITE
}

fn positive(value: f64) -> Result<u32, &'static str> {
    if !(1.0..=u32::MAX as f64).contains(&value) || value.fract() != 0.0 {
        return Err("Invalid id or page");
    }
    Ok(value as u32)
}

pub fn search_url(keyword: &str, page: f64) -> Result<String, &'static str> {
    let page = positive(page)?;
    if keyword.is_empty() || keyword.len() > 4096 {
        return Err("Invalid search keyword");
    }
    let query = form_urlencoded::Serializer::new(String::new())
        .append_pair("q", keyword)
        .finish();
    Ok(format!("{SITE}/search?page={page}&{query}"))
}

pub fn post_url(id: f64, page: f64) -> Result<String, &'static str> {
    Ok(format!("{SITE}/post-{}-{}", positive(id)?, positive(page)?))
}

fn valid_category(category: &str) -> bool {
    category.len() <= 128
        && category
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

pub fn posts_url(page: f64, sort: &str, category: &str) -> Result<String, &'static str> {
    let page = positive(page)?;
    if !matches!(sort, "replyTime" | "postTime") || !valid_category(category) {
        return Err("Invalid getPosts parameters");
    }
    Ok(if category.is_empty() {
        format!("{SITE}/page-{page}?sortBy={sort}")
    } else {
        format!("{SITE}/categories/{category}/page-{page}")
    })
}

#[derive(Debug, PartialEq, Default)]
pub enum Viewer {
    #[default]
    Unknown,
    Guest,
    Member(u32),
}

#[derive(Debug, PartialEq, Default, Deserialize)]
pub struct Category {
    #[serde(rename = "cn_text")]
    pub name: String,
    #[serde(rename = "key")]
    pub slug: String,
}

#[derive(Debug, PartialEq, Default, Deserialize)]
pub struct Author {
    pub uid: u32,
    pub name: String,
}

#[derive(Debug, PartialEq, Default)]
pub struct Post {
    pub id: u32,
    pub title: String,
    pub author: Author,
    pub views: u32,
    pub comments: u32,
    pub pinned: bool,
    pub locked: bool,
    pub award: bool,
    pub last_commenter: Author,
    pub last_time: i64,
    pub category: Category,
}

#[derive(Debug, PartialEq)]
pub struct Page {
    pub viewer: Viewer,
    pub posts: Vec<Post>,
    pub categories: Vec<Category>,
    pub current: u32,
    pub total: u32,
    pub has_prev: bool,
    pub page_size: u32,
}
