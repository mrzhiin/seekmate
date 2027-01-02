use seekmate_core::api::{attendance_url, categories_url, unread_url, user_url};
use seekmate_core::writes;
use seekmate_core::{Viewer, post_url, posts_url, search_url, session_url};

#[cxx::bridge(namespace = "seekmate")]
mod ffi {
    struct Category {
        name: String,
        slug: String,
    }

    struct Author {
        uid: u32,
        name: String,
    }

    struct Post {
        id: u32,
        title: String,
        author: Author,
        views: u32,
        comments: u32,
        pinned: bool,
        locked: bool,
        award: bool,
        last_commenter: Author,
        last_time: i64,
        category: Category,
    }

    #[derive(PartialEq, Eq)]
    struct Identity {
        guest: bool,
        user_id: u32,
    }

    struct Page {
        viewer: Identity,
        posts: Vec<Post>,
        categories: Vec<Category>,
        current: u32,
        total: u32,
        has_prev: bool,
        page_size: u32,
    }

    struct Failure {
        message: String,
        review: bool,
    }

    struct Attendance {
        member_id: u32,
        coins: f64,
    }

    struct User {
        uid: u32,
        name: String,
        rank: f64,
        created_at: i64,
        coin: f64,
        stardust: f64,
        posts: u32,
        comments: u32,
        has_favorites: bool,
        favorites: u32,
        following: u32,
        followers: u32,
    }

    #[derive(Default)]
    struct Reactions {
        upvotes: u32,
        upvoted: bool,
        downvotes: u32,
        downvoted: bool,
        likes: u32,
        liked: bool,
    }

    struct Comment {
        id: u32,
        floor: u32,
        author: Author,
        markdown: String,
        created: i64,
        hot: bool,
        pinned: bool,
        blocked: bool,
        is_op: bool,
        reactions: Reactions,
    }

    struct PostPage {
        viewer: Identity,
        id: u32,
        title: String,
        author: Author,
        category: Category,
        comment_id: u32,
        markdown: String,
        created: i64,
        edited: i64,
        has_edit: bool,
        reactions: Reactions,
        favorites: u32,
        collected: bool,
        comments: Vec<Comment>,
        current: u32,
        total: u32,
        page_size: u32,
    }

    struct WriteRequest {
        url: String,
        payload: Vec<u8>,
        csrf: bool,
    }

    extern "Rust" {
        fn check_in(random: bool) -> WriteRequest;
        fn set_collection(id: f64, action: &str) -> Result<WriteRequest>;
        fn upvote(id: f64) -> Result<WriteRequest>;
        fn appreciate(id: f64) -> Result<WriteRequest>;
        fn block_member(name: &str) -> Result<WriteRequest>;
        fn create_comment(id: f64, content: &str) -> Result<WriteRequest>;
        fn create_post(
            title: &str,
            content: &str,
            category: &str,
            rank: f64,
        ) -> Result<WriteRequest>;
        type Body;
        fn body() -> Box<Body>;
        fn push(self: &mut Body, chunk: &[u8]) -> Result<()>;
        fn failure(data: &Body, http: i32, account: bool, attendance: bool, url: &str) -> Failure;
        fn attendance_url() -> String;
        fn categories_url() -> String;
        fn unread_url() -> String;
        fn user_url(uid: f64) -> Result<String>;
        fn categories(data: &Body) -> Result<Vec<Category>>;
        fn attendance(data: &Body) -> Result<Attendance>;
        fn unread(self: &Body) -> Result<u64>;
        fn user(data: &Body, uid: u32) -> Result<User>;
        fn search_url(keyword: &str, page: f64) -> Result<String>;
        fn post_url(id: f64, page: f64) -> Result<String>;
        fn finish_post(parser: Box<Parser>, id: u32, page: u32) -> Result<PostPage>;
        type Parser;
        fn posts_url(page: f64, sort: &str, category: &str) -> Result<String>;
        fn session_url() -> &'static str;
        fn parser(session_only: bool) -> Box<Parser>;
        fn finish_viewer(parser: Box<Parser>) -> Result<Identity>;
        fn write(self: &mut Parser, bytes: &[u8]) -> Result<()>;
        fn finish(parser: Box<Parser>) -> Result<Page>;
    }
}

impl From<writes::WriteRequest> for ffi::WriteRequest {
    fn from(w: writes::WriteRequest) -> Self {
        Self {
            url: w.url,
            payload: w.payload,
            csrf: w.csrf,
        }
    }
}

fn check_in(random: bool) -> ffi::WriteRequest {
    writes::check_in(random).into()
}

fn set_collection(id: f64, action: &str) -> Result<ffi::WriteRequest, &'static str> {
    writes::set_collection(id, action).map(Into::into)
}

fn upvote(id: f64) -> Result<ffi::WriteRequest, &'static str> {
    writes::upvote(id).map(Into::into)
}

fn appreciate(id: f64) -> Result<ffi::WriteRequest, &'static str> {
    writes::appreciate(id).map(Into::into)
}

fn block_member(name: &str) -> Result<ffi::WriteRequest, &'static str> {
    writes::block_member(name).map(Into::into)
}

fn create_comment(id: f64, content: &str) -> Result<ffi::WriteRequest, &'static str> {
    writes::create_comment(id, content).map(Into::into)
}

fn create_post(
    title: &str,
    content: &str,
    category: &str,
    rank: f64,
) -> Result<ffi::WriteRequest, &'static str> {
    writes::create_post(title, content, category, rank).map(Into::into)
}

#[derive(Default)]
struct Body(seekmate_core::api::Body);

impl Body {
    fn push(&mut self, chunk: &[u8]) -> Result<(), &'static str> {
        self.0.push(chunk)
    }
    fn unread(&self) -> Result<u64, &'static str> {
        self.0.unread()
    }
}

fn body() -> Box<Body> {
    Box::default()
}

fn failure(data: &Body, http: i32, private: bool, attendance: bool, url: &str) -> ffi::Failure {
    let (message, review) = if url.ends_with("/api/statistics/upvote") {
        data.0.upvote_failure(http)
    } else {
        data.0.failure(http, private, attendance)
    }
    .unwrap_or_default();
    ffi::Failure { message, review }
}

fn categories(data: &Body) -> Result<Vec<ffi::Category>, &'static str> {
    Ok(data.0.categories()?.into_iter().map(Into::into).collect())
}

fn attendance(data: &Body) -> Result<ffi::Attendance, &'static str> {
    Ok(match data.0.attendance()? {
        None => ffi::Attendance {
            member_id: 0,
            coins: 0.0,
        },
        Some(r) => ffi::Attendance {
            member_id: r.member_id,
            coins: r.gain,
        },
    })
}

fn user(data: &Body, uid: u32) -> Result<ffi::User, &'static str> {
    let u = data.0.user(uid)?;
    Ok(ffi::User {
        uid: u.uid,
        name: u.name,
        rank: u.rank,
        created_at: u.created_at,
        coin: u.coin,
        stardust: u.stardust,
        posts: u.n_post,
        comments: u.n_comment,
        has_favorites: u.collection_count.is_some(),
        favorites: u.collection_count.unwrap_or_default(),
        following: u.follows,
        followers: u.fans,
    })
}

impl From<&seekmate_core::post::Comment> for ffi::Reactions {
    fn from(c: &seekmate_core::post::Comment) -> Self {
        Self {
            upvotes: c.upvote_count,
            upvoted: c.upvoted,
            downvotes: c.dislike_count,
            downvoted: c.disliked,
            likes: c.like_count,
            liked: c.liked,
        }
    }
}

fn finish_post(parser: Box<Parser>, id: u32, page: u32) -> Result<ffi::PostPage, &'static str> {
    let p = parser.0.finish_post(id, page)?;
    let op = p.original.as_ref();
    let edited = op.and_then(|c| c.time.edited);
    Ok(ffi::PostPage {
        viewer: p.viewer.into(),
        id: p.id,
        title: p.title,
        author: p.author.into(),
        category: p.category.into(),
        comment_id: op.map_or(0, |c| c.comment_id),
        created: op.map_or(0, |c| c.time.created),
        edited: edited.unwrap_or_default(),
        has_edit: edited.is_some(),
        reactions: op.map(Into::into).unwrap_or_default(),
        markdown: p.original.map(|c| c.markdown).unwrap_or_default(),
        favorites: p.favorites,
        collected: p.collected,
        comments: p
            .comments
            .into_iter()
            .map(|c| ffi::Comment {
                reactions: (&c).into(),
                id: c.comment_id,
                floor: c.floor_index,
                author: ffi::Author {
                    uid: c.poster.uid,
                    name: c.poster.name,
                },
                markdown: c.markdown,
                created: c.time.created,
                hot: c.hot,
                pinned: c.pinned,
                blocked: c.blocked,
                is_op: c.poster.is_op,
            })
            .collect(),
        current: p.current,
        total: p.total,
        page_size: p.page_size,
    })
}

struct Parser(seekmate_core::Parser);

impl Parser {
    fn write(&mut self, bytes: &[u8]) -> Result<(), &'static str> {
        self.0.write(bytes)
    }
}

fn parser(session_only: bool) -> Box<Parser> {
    Box::new(Parser(if session_only {
        seekmate_core::Parser::for_session()
    } else {
        seekmate_core::Parser::new()
    }))
}

impl From<Viewer> for ffi::Identity {
    fn from(viewer: Viewer) -> Self {
        Self {
            guest: viewer == Viewer::Guest,
            user_id: match viewer {
                Viewer::Member(id) => id,
                _ => 0,
            },
        }
    }
}

fn finish_viewer(parser: Box<Parser>) -> Result<ffi::Identity, &'static str> {
    parser.0.finish_viewer().map(Into::into)
}

fn finish(parser: Box<Parser>) -> Result<ffi::Page, &'static str> {
    parser.0.finish().map(Into::into)
}

impl From<seekmate_core::Author> for ffi::Author {
    fn from(a: seekmate_core::Author) -> Self {
        Self {
            uid: a.uid,
            name: a.name,
        }
    }
}

impl From<seekmate_core::Category> for ffi::Category {
    fn from(c: seekmate_core::Category) -> Self {
        Self {
            name: c.name,
            slug: c.slug,
        }
    }
}

impl From<seekmate_core::Page> for ffi::Page {
    fn from(page: seekmate_core::Page) -> Self {
        Self {
            viewer: page.viewer.into(),
            posts: page
                .posts
                .into_iter()
                .map(|p| ffi::Post {
                    id: p.id,
                    title: p.title,
                    author: p.author.into(),
                    views: p.views,
                    comments: p.comments,
                    pinned: p.pinned,
                    locked: p.locked,
                    award: p.award,
                    last_commenter: p.last_commenter.into(),
                    last_time: p.last_time,
                    category: p.category.into(),
                })
                .collect(),
            categories: page.categories.into_iter().map(Into::into).collect(),
            current: page.current,
            total: page.total,
            has_prev: page.has_prev,
            page_size: page.page_size,
        }
    }
}
