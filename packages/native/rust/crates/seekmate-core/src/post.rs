use crate::parser::{MAX_ITEMS, MAX_TEXT, timestamp, viewer};
use crate::{Author, Category, Viewer, api::date};
use serde::{Deserialize, Deserializer, de::Error};

#[derive(Deserialize)]
struct Config {
    #[serde(default, deserialize_with = "viewer")]
    user: Viewer,
    #[serde(rename = "commmentPerPage")]
    page_size: u32,
    #[serde(rename = "postData")]
    post: PostData,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PostData {
    post_id: u32,
    post_page: u32,
    post_page_count: u32,
    title: String,
    op: Author,
    category: String,
    category_word: String,
    collection_count: u32,
    collected: bool,
    comments: Vec<Comment>,
}

#[derive(Deserialize)]
pub struct Poster {
    pub uid: u32,
    pub name: String,
    #[serde(rename = "isOp")]
    pub is_op: bool,
}

fn edited_date<'de, D: Deserializer<'de>>(d: D) -> Result<Option<i64>, D::Error> {
    Option::<String>::deserialize(d)?
        .filter(|s| !s.is_empty())
        .map(|s| timestamp(&s).ok_or_else(|| D::Error::custom("Invalid edit date")))
        .transpose()
}

#[derive(Deserialize)]
pub struct Time {
    #[serde(rename = "createdDate", deserialize_with = "date")]
    pub created: i64,
    #[serde(rename = "editedDate", default, deserialize_with = "edited_date")]
    pub edited: Option<i64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Comment {
    pub comment_id: u32,
    pub floor_index: u32,
    pub poster: Poster,
    pub time: Time,
    pub markdown: String,
    pub hot: bool,
    #[serde(rename = "pined")]
    pub pinned: bool,
    pub blocked: bool,
    pub liked: bool,
    pub disliked: bool,
    pub upvoted: bool,
    pub like_count: u32,
    pub dislike_count: u32,
    pub upvote_count: u32,
}

pub struct PostPage {
    pub viewer: Viewer,
    pub id: u32,
    pub title: String,
    pub author: Author,
    pub category: Category,
    pub original: Option<Comment>,
    pub comments: Vec<Comment>,
    pub current: u32,
    pub total: u32,
    pub page_size: u32,
    pub favorites: u32,
    pub collected: bool,
}

pub(crate) fn parse(data: &[u8], id: u32, page: u32) -> Result<PostPage, &'static str> {
    let config: Config = serde_json::from_slice(data).map_err(|_| "Invalid post config")?;
    let mut p = config.post;
    if p.post_id != id
        || p.post_page != page
        || p.post_page_count < page
        || config.page_size == 0
        || p.comments.len() > MAX_ITEMS
        || p.title.len() > MAX_TEXT
        || p.op.name.len() > MAX_TEXT
        || p.category.trim().is_empty()
        || p.category.len() > MAX_TEXT
        || p.category_word.len() > MAX_TEXT
        || p.comments.iter().any(|c| {
            c.comment_id == 0 || c.poster.name.len() > MAX_TEXT || c.markdown.len() > 512 << 10
        })
    {
        return Err("Invalid post page");
    }
    // The OP may be absent on later pages or appear after a pinned reply.
    let original = p
        .comments
        .iter()
        .position(|c| c.floor_index == 0)
        .map(|i| p.comments.remove(i));
    if p.comments.iter().any(|c| c.floor_index == 0) {
        return Err("Ambiguous post body");
    }
    Ok(PostPage {
        viewer: config.user,
        id,
        title: p.title,
        author: p.op,
        category: Category {
            name: p.category_word,
            slug: p.category,
        },
        original,
        comments: p.comments,
        current: page,
        total: p.post_page_count,
        page_size: config.page_size,
        favorites: p.collection_count,
        collected: p.collected,
    })
}
