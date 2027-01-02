use crate::parser::{MAX_ITEMS, MAX_TEXT, timestamp};
use crate::{Category, SITE, positive};
use serde::{Deserialize, Deserializer, de::Error};

pub fn user_url(uid: f64) -> Result<String, &'static str> {
    Ok(format!("{SITE}/api/account/getInfo/{}", positive(uid)?))
}

pub fn categories_url() -> String {
    format!("{SITE}/api/content/list-categories")
}

pub fn unread_url() -> String {
    format!("{SITE}/api/notification/unread-count")
}

pub fn attendance_url() -> String {
    format!("{SITE}/api/attendance/board?page=1")
}

#[derive(Default)]
pub struct Body(Vec<u8>);

#[derive(Deserialize)]
struct Status {
    success: Option<bool>,
    status: Option<i32>,
}

#[derive(Deserialize)]
struct List<T> {
    data: Vec<T>,
}

pub(crate) fn date<'de, D: Deserializer<'de>>(d: D) -> Result<i64, D::Error> {
    timestamp(&String::deserialize(d)?).ok_or_else(|| D::Error::custom("Invalid date"))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct User {
    #[serde(rename = "member_id")]
    pub uid: u32,
    #[serde(rename = "member_name")]
    pub name: String,
    pub rank: f64,
    #[serde(rename = "created_at", deserialize_with = "date")]
    pub created_at: i64,
    pub coin: f64,
    pub stardust: f64,
    pub n_post: u32,
    pub n_comment: u32,
    pub collection_count: Option<u32>,
    pub follows: u32,
    pub fans: u32,
}

#[derive(Deserialize)]
pub struct Record {
    #[serde(rename = "id")]
    _id: u64,
    pub member_id: u32,
    #[serde(rename = "day_id")]
    _day_id: u32,
    pub gain: f64,
    #[serde(rename = "created_at")]
    _created_at: String,
}

impl Body {
    pub fn push(&mut self, chunk: &[u8]) -> Result<(), &'static str> {
        if chunk.len() > (1 << 20) - self.0.len() {
            return Err("JSON response too large");
        }
        self.0.extend_from_slice(chunk);
        Ok(())
    }

    // Read the error envelope even on non-2xx responses, never forward server text.
    pub fn failure(&self, http: i32, private: bool, attendance: bool) -> Option<(String, bool)> {
        let status = self
            .0
            .trim_ascii_start()
            .starts_with(b"{")
            .then(|| serde_json::from_slice::<Status>(&self.0).ok())
            .flatten();
        let success = status.as_ref().and_then(|s| s.success);
        let code = status.as_ref().and_then(|s| s.status);
        let review = http == 401 || (success == Some(false) && (private || code == Some(401)));
        let kind = if !(200..300).contains(&http) {
            "HTTP error"
        } else if success == Some(false) || (success.is_none() && code.is_some_and(|c| c >= 400)) {
            "Business error"
        } else if status.is_none() || (!attendance && success != Some(true)) {
            "Invalid API response"
        } else {
            return None;
        };
        let mut message = format!("{kind}: HTTP {http}");
        if let Some(code) = code {
            message.push_str(&format!(", status {code}"));
        }
        Some((message, review))
    }

    pub fn upvote_failure(&self, http: i32) -> Option<(String, bool)> {
        let (error, review) = self.failure(http, true, false)?;
        #[derive(Deserialize)]
        struct Rejection {
            success: bool,
            status: Option<i32>,
            message: Option<String>,
        }
        // Only pass fixed error tags to JS, never the server's message.
        let rejection = self.parse::<Rejection>().ok().filter(|r| !r.success);
        if http == 401 || rejection.as_ref().is_some_and(|r| r.status == Some(401)) {
            return Some((format!("UPVOTE_AUTH: {error}"), true));
        }
        let Some(message) = rejection.and_then(|r| r.message) else {
            return Some((error, review));
        };
        let text: String = message.split_whitespace().collect();
        let tag = if text.contains("点赞")
            && text.contains("自己")
            && ["不能", "不可", "无法", "不允许", "禁止"]
                .iter()
                .any(|word| text.contains(word))
        {
            "UPVOTE_SELF"
        } else if text.contains("24小时")
            && text.contains("点赞")
            && text.contains("评论")
            && text.contains("超过")
        {
            "UPVOTE_QUOTA"
        } else {
            return Some((error, review));
        };
        Some((format!("{tag}: {error}"), false))
    }

    fn parse<T: serde::de::DeserializeOwned>(&self) -> Result<T, &'static str> {
        serde_json::from_slice(&self.0).map_err(|_| "Invalid API response")
    }

    pub fn categories(&self) -> Result<Vec<Category>, &'static str> {
        let items = self.parse::<List<Category>>()?.data;
        if items.len() > MAX_ITEMS
            || items.iter().any(|c| {
                c.slug.trim().is_empty() || c.slug.len() > MAX_TEXT || c.name.len() > MAX_TEXT
            })
        {
            return Err("Invalid categories");
        }
        Ok(items)
    }

    pub fn user(&self, uid: u32) -> Result<User, &'static str> {
        #[derive(Deserialize)]
        struct Profile {
            detail: User,
        }
        let user = self.parse::<Profile>()?.detail;
        if user.uid != uid || user.name.len() > MAX_TEXT {
            return Err("Invalid user profile");
        }
        Ok(user)
    }

    pub fn unread(&self) -> Result<u64, &'static str> {
        #[derive(Deserialize)]
        struct Counts {
            message: u32,
            #[serde(rename = "atMe")]
            at_me: u32,
            reply: u32,
            all: u32,
        }
        #[derive(Deserialize)]
        struct Notification {
            #[serde(rename = "unreadCount")]
            counts: Counts,
        }
        let c = self.parse::<Notification>()?.counts;
        Ok(u64::from(c.message) + u64::from(c.at_me) + u64::from(c.reply) + u64::from(c.all))
    }

    pub fn attendance(&self) -> Result<Option<Record>, &'static str> {
        #[derive(Deserialize)]
        struct Board {
            // Only an explicit null can trigger automatic check-in.
            #[serde(deserialize_with = "Option::deserialize")]
            record: Option<Record>,
        }
        let record = self.parse::<Board>()?.record;
        if record.as_ref().is_some_and(|r| r.member_id == 0) {
            return Err("Invalid attendance record");
        }
        Ok(record)
    }
}
