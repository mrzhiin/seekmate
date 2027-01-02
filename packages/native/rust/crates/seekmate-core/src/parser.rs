use crate::{Author, Category, Page, Post, Viewer};
use base64::{Engine, engine::general_purpose::STANDARD};
use chrono::{DateTime, FixedOffset, NaiveDateTime};
use html_escape::decode_html_entities;
use lol_html::{HtmlRewriter, MemorySettings, Settings, element, end_tag, text};
use serde::{Deserialize, Deserializer};
use std::{cell::RefCell, rc::Rc};

const MAX_BODY: usize = 8 << 20;
const MAX_CONFIG: usize = 1 << 20;
pub(crate) const MAX_TEXT: usize = 16 << 10;
pub(crate) const MAX_ITEMS: usize = 512;

#[derive(Deserialize)]
struct Config {
    #[serde(default, deserialize_with = "viewer")]
    user: Viewer,
    #[serde(rename = "allCategory")]
    categories: Vec<Category>,
    #[serde(rename = "commmentPerPage")]
    page_size: u32,
}

// Missing user defaults to Unknown; only an explicit null means Guest.
pub(crate) fn viewer<'de, D: Deserializer<'de>>(d: D) -> Result<Viewer, D::Error> {
    #[derive(Deserialize)]
    struct User {
        member_id: Option<u32>,
    }
    Ok(match Option::<User>::deserialize(d)? {
        None => Viewer::Guest,
        Some(User {
            member_id: Some(id),
        }) if id > 0 => Viewer::Member(id),
        Some(_) => Viewer::Unknown,
    })
}

#[derive(Default)]
struct State {
    script_seen: bool,
    config: String,
    current: String,
    ellipsis: String,
    last_link: u32,
    prev: bool,
    posts: Vec<Post>,
    row: Option<Row>,
    count: usize,
}

#[derive(Default)]
struct Row {
    post: Post,
    avatar_uid: u32,
    title: Link,
    author: Link,
    commenter: Link,
    category: Link,
}

#[derive(Default)]
struct Link {
    href: Option<String>,
    text: String,
    first: bool,
}

fn number(s: &str) -> u32 {
    s.split(|c: char| !c.is_ascii_digit())
        .find(|v| !v.is_empty())
        .and_then(|v| v.parse().ok())
        .unwrap_or(0)
}

fn after(s: &str, prefix: &str) -> u32 {
    s.split_once(prefix)
        .and_then(|(_, value)| {
            value
                .split(|c: char| !c.is_ascii_digit())
                .next()?
                .parse()
                .ok()
        })
        .unwrap_or(0)
}

pub(crate) fn timestamp(title: &str) -> Option<i64> {
    if let Ok(date) = DateTime::parse_from_rfc3339(title) {
        return Some(date.timestamp_millis());
    }
    // NodeSeek displays zone-less timestamps in China Standard Time.
    let local = NaiveDateTime::parse_from_str(title, "%Y-%m-%d %H:%M:%S").ok()?;
    Some(
        local
            .and_local_timezone(FixedOffset::east_opt(8 * 3600)?)
            .single()?
            .timestamp_millis(),
    )
}

impl Link {
    fn label(&self) -> String {
        decode_html_entities(&self.text).trim().to_owned()
    }

    fn author(&self) -> Author {
        Author {
            uid: after(self.href.as_deref().unwrap_or_default(), "/space/"),
            name: self.label(),
        }
    }
}

impl Row {
    fn finish(self) -> Option<Post> {
        let mut post = self.post;
        post.id = after(self.title.href.as_deref()?, "post-");
        post.title = self.title.label();
        post.author = self.author.author();
        if post.author.uid == 0 {
            post.author.uid = self.avatar_uid;
        }
        post.last_commenter = self.commenter.author();
        post.category.name = self.category.label();
        post.category.slug = self
            .category
            .href?
            .strip_prefix("/categories/")?
            .trim()
            .to_owned();
        (post.id > 0 && !post.category.slug.is_empty()).then_some(post)
    }
}

fn append(dest: &mut String, text: &str, limit: usize) -> lol_html::HandlerResult {
    if dest.len() + text.len() > limit {
        return Err("Text limit exceeded".into());
    }
    dest.push_str(text);
    Ok(())
}

pub struct Parser {
    html: HtmlRewriter<'static, fn(&[u8])>,
    state: Rc<RefCell<State>>,
    size: usize,
}

impl Default for Parser {
    fn default() -> Self {
        Self::new()
    }
}

impl Parser {
    pub fn new() -> Self {
        Self::build(false)
    }

    pub fn for_session() -> Self {
        Self::build(true)
    }

    fn build(session_only: bool) -> Self {
        let state = Rc::new(RefCell::new(State::default()));
        let mut settings = Settings::new()
            .with_memory_settings(MemorySettings::new().with_max_allowed_memory_usage(2 << 20));
        macro_rules! on {
            ($selector:expr, |$s:ident, $el:ident| $body:block) => {{
                let shared = state.clone();
                settings = settings.append_element_content_handler(element!($selector, move |$el| {
                    let $s = &mut *shared.borrow_mut();
                    $body
                    Ok(())
                }));
            }};
        }
        macro_rules! capture {
            ($selector:expr, $field:ident, $limit:expr) => {{
                let shared = state.clone();
                settings =
                    settings.append_element_content_handler(text!($selector, move |chunk| {
                        append(&mut shared.borrow_mut().$field, chunk.as_str(), $limit)
                    }));
            }};
        }
        on!("script#temp-script", |s, _el| {
            if s.script_seen {
                return Err("Ambiguous config".into());
            }
            s.script_seen = true;
        });
        capture!("script#temp-script", config, MAX_CONFIG);
        if session_only {
            return Self {
                html: HtmlRewriter::new(settings, |_| {}),
                state,
                size: 0,
            };
        }
        // NodeSeek renders the same pager above and below the list.
        on!(".pager-cur", |s, _el| {
            append(&mut s.current, " ", MAX_TEXT)?;
        });
        capture!(".pager-cur", current, MAX_TEXT);
        capture!("[class*='pager'] .ellipsis", ellipsis, MAX_TEXT);
        on!(".pager-prev a, a.pager-prev[href]", |s, _el| {
            s.prev = true;
        });
        on!(
            ".pager-next a, .pager-pos a, a.pager-next, a.pager-pos",
            |s, el| {
                let href = el.get_attribute("href").unwrap_or_default();
                let href = decode_html_entities(&href);
                s.last_link = s
                    .last_link
                    .max(after(&href, "/page-"))
                    .max(after(&href, "?page="))
                    .max(after(&href, "&page="));
            }
        );

        let rows = state.clone();
        on!(".post-list-item", |s, el| {
            if s.row.is_some() || s.count >= MAX_ITEMS {
                return Err("Invalid list".into());
            }
            s.count += 1;
            s.row = Some(Row::default());
            let rows = rows.clone();
            el.on_end_tag(end_tag!(move |_| {
                let mut s = rows.borrow_mut();
                if let Some(post) = s.row.take().and_then(Row::finish) {
                    s.posts.push(post);
                }
                Ok(())
            }))?;
        });
        macro_rules! item {
            ($selector:literal, |$row:ident, $el:ident| $body:block) => {
                on!(concat!(".post-list-item ", $selector), |s, $el| {
                    if let Some($row) = s.row.as_mut() $body
                });
            };
        }
        // A link can contain nested elements and split UTF-8/entities. Decode only after joining.
        macro_rules! link {
            ($selector:literal, $field:ident) => {{
                item!($selector, |row, el| {
                    let link = &mut row.$field;
                    link.first = link.href.is_none();
                    if link.first {
                        let href = el.get_attribute("href").unwrap_or_default();
                        if href.len() > MAX_TEXT {
                            return Err("Link limit exceeded".into());
                        }
                        link.href = Some(href);
                    }
                });
                let shared = state.clone();
                settings = settings.append_element_content_handler(text!(
                    concat!(".post-list-item ", $selector),
                    move |chunk| {
                        if let Some(row) = &mut shared.borrow_mut().row
                            && row.$field.first
                        {
                            append(&mut row.$field.text, chunk.as_str(), MAX_TEXT)?;
                        }
                        Ok(())
                    }
                ));
            }};
        }
        link!(".post-title a", title);
        link!(".info-author a[href^='/space/']", author);
        link!(".info-last-commenter a", commenter);
        link!("a[href^='/categories/']", category);
        item!("img[src*='/avatar/']", |row, el| {
            if row.avatar_uid == 0 {
                row.avatar_uid = after(&el.get_attribute("src").unwrap_or_default(), "/avatar/");
            }
        });
        item!("[title*='views']", |row, el| {
            row.post.views = number(&el.get_attribute("title").unwrap_or_default());
        });
        item!("[title*='comments']", |row, el| {
            row.post.comments = number(&el.get_attribute("title").unwrap_or_default());
        });
        item!(".info-last-comment-time time", |row, el| {
            row.post.last_time =
                timestamp(&el.get_attribute("title").unwrap_or_default()).unwrap_or(0);
        });
        item!(".iconpark-icon.pined", |row, _el| {
            row.post.pinned = true;
        });
        item!(".iconpark-icon.award", |row, _el| {
            row.post.award = true;
        });
        item!(".iconpark-icon use[href='#lock']", |row, _el| {
            row.post.locked = true;
        });
        Self {
            html: HtmlRewriter::new(settings, |_| {}),
            state,
            size: 0,
        }
    }

    pub fn write(&mut self, bytes: &[u8]) -> Result<(), &'static str> {
        if bytes.len() > MAX_BODY - self.size {
            return Err("Response too large");
        }
        self.size += bytes.len();
        self.html
            .write(bytes)
            .map_err(|_| "Invalid or oversized HTML")
    }

    fn decode_config(self) -> Result<(State, Vec<u8>), &'static str> {
        self.html.end().map_err(|_| "Incomplete HTML")?;
        let state = self.state.take();
        if !state.script_seen || state.row.is_some() {
            return Err("Invalid page config");
        }
        let data = STANDARD
            .decode(state.config.trim())
            .map_err(|_| "Invalid page encoding")?;
        Ok((state, data))
    }

    pub fn finish_post(self, id: u32, page: u32) -> Result<crate::post::PostPage, &'static str> {
        let (_, data) = self.decode_config()?;
        crate::post::parse(&data, id, page)
    }

    fn finish_config(self) -> Result<(State, Config), &'static str> {
        let (state, data) = self.decode_config()?;
        let config: Config = serde_json::from_slice(&data).map_err(|_| "Invalid page config")?;
        if config.page_size == 0
            || config.categories.len() > MAX_ITEMS
            || config.categories.iter().any(|c| {
                c.slug.trim().is_empty() || c.slug.len() > MAX_TEXT || c.name.len() > MAX_TEXT
            })
        {
            return Err("Invalid page config");
        }
        Ok((state, config))
    }

    pub fn finish_viewer(self) -> Result<Viewer, &'static str> {
        self.finish_config().map(|(_, config)| config.user)
    }

    pub fn finish(self) -> Result<Page, &'static str> {
        let (state, config) = self.finish_config()?;
        let current = number(&state.current).max(1);
        Ok(Page {
            viewer: config.user,
            posts: state.posts,
            categories: config.categories,
            current,
            total: current
                .max(state.last_link)
                .max(after(&state.ellipsis, "..")),
            has_prev: state.prev && current > 1,
            page_size: config.page_size,
        })
    }
}
