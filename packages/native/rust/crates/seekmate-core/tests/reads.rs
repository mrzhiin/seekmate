use base64::{Engine, engine::general_purpose::STANDARD};
use seekmate_core::{
    Parser, Viewer,
    api::{Body, user_url},
    post_url, search_url,
};
use serde_json::{Value, json};

fn body(value: Value) -> Body {
    let mut body = Body::default();
    for chunk in value.to_string().as_bytes().chunks(3) {
        body.push(chunk).unwrap();
    }
    body
}

#[test]
fn only_trusted_read_urls() {
    assert_eq!(
        search_url("中文 & + #", 2.).unwrap(),
        "https://www.nodeseek.com/search?page=2&q=%E4%B8%AD%E6%96%87+%26+%2B+%23"
    );
    assert_eq!(
        post_url(42., 1.).unwrap(),
        "https://www.nodeseek.com/post-42-1"
    );
    assert_eq!(
        user_url(42.).unwrap(),
        "https://www.nodeseek.com/api/account/getInfo/42"
    );
    for n in [0., -1., f64::NAN, f64::INFINITY, 1.5, 4294967296.] {
        assert!(search_url("ok", n).is_err());
        assert!(post_url(n, 1.).is_err());
        assert!(post_url(1., n).is_err());
        assert!(user_url(n).is_err());
    }
    assert!(search_url("", 1.).is_err());
}

#[test]
fn api_errors_keep_status_without_leaking_response() {
    for code in [401, 403, 404, 500] {
        let data = body(json!({"success":false, "status":code, "message":"private"}));
        let (message, review) = data.failure(200, false, false).unwrap();
        assert_eq!(review, code == 401);
        assert_eq!(message, format!("Business error: HTTP 200, status {code}"));
        assert!(data.failure(500, true, false).unwrap().1);
        assert!(data.failure(200, true, true).unwrap().1);
    }
    let ok = body(json!({"success":true, "status":401}));
    assert_eq!(ok.failure(200, false, false), None);
    assert!(!ok.failure(500, false, false).unwrap().1);
    let mut invalid = Body::default();
    invalid.push(b"<html>challenge</html>").unwrap();
    assert!(!invalid.failure(200, true, true).unwrap().1);
    assert!(invalid.push(&vec![0; 1 << 20]).is_err());
}

#[test]
fn json_contracts() {
    let user = body(json!({"success":true,"detail":{
        "member_id":42,"member_name":"张 😀","rank":1,"coin":2.5,"stardust":3,
        "nPost":4,"nComment":5,"follows":6,"fans":7,"created_at":"2026-01-01T00:00:00Z"
    }}));
    let profile = user.user(42).unwrap();
    assert_eq!(profile.name, "张 😀");
    assert_eq!(profile.created_at, 1767225600000);
    assert_eq!(profile.collection_count, None);
    assert!(user.user(43).is_err());
    let categories = body(json!({"success":true,"data":[{"key":"general","cn_text":"日常"}]}));
    assert_eq!(categories.categories().unwrap()[0].name, "日常");
    assert!(
        body(json!({"data":[{"key":" ","cn_text":""}]}))
            .categories()
            .is_err()
    );
    let unread =
        body(json!({"success":true,"unreadCount":{"message":1,"atMe":2,"reply":3,"all":4}}));
    assert_eq!(unread.unread().unwrap(), 10);
    assert!(body(json!({"unreadCount":{"all":2}})).unread().is_err());
    let empty = body(json!({"record":null}));
    assert_eq!(empty.failure(200, true, true), None);
    assert!(empty.attendance().unwrap().is_none());
    assert!(body(json!({})).attendance().is_err());
    assert!(
        body(json!({"status":500,"record":null}))
            .failure(200, true, true)
            .is_some()
    );
    let board =
        body(json!({"record":{"id":1,"member_id":42,"day_id":12,"gain":0,"created_at":"today"}}));
    assert_eq!(board.attendance().unwrap().unwrap().gain, 0.);
    assert!(body(json!({"record":{"gain":4}})).attendance().is_err());
}

fn script(config: &Value) -> String {
    format!(
        "<script id=temp-script>{}</script>",
        STANDARD.encode(config.to_string())
    )
}

#[test]
fn post_and_later_comments_match_legacy_fixture() {
    let mut config: Value = serde_json::from_str(include_str!("post.json")).unwrap();
    for page in [1, 2] {
        if page == 2 {
            config["postData"]["postPage"] = json!(2);
            config["postData"]["comments"].as_array_mut().unwrap().pop();
        }
        let html = script(&config);
        for size in [1, 19, html.len()] {
            let mut parser = Parser::for_session();
            for chunk in html.as_bytes().chunks(size) {
                parser.write(chunk).unwrap();
            }
            let p = parser.finish_post(123, page).unwrap();
            assert_eq!(p.viewer, Viewer::Guest);
            assert_eq!((p.current, p.total, p.page_size), (page, 2, 20));
            assert_eq!(p.title, "中文 😀");
            assert_eq!(p.comments.len(), 1);
            assert_eq!(p.favorites, 8);
            assert!(p.collected);
            let reply = &p.comments[0];
            assert_eq!(
                (reply.comment_id, reply.floor_index, reply.poster.uid),
                (11, 1, 50)
            );
            assert!(reply.hot && reply.pinned && !reply.poster.is_op);
            assert_eq!(reply.markdown, "回复 😀");
            if page == 1 {
                let op = p.original.unwrap();
                assert_eq!(op.comment_id, 10);
                assert_eq!(op.markdown, "**原帖** & 中文");
                assert_eq!(op.time.created, 1767225600000);
                assert_eq!(op.time.edited, Some(1767225601000));
                assert_eq!((op.upvote_count, op.like_count), (2, 3));
            } else {
                assert!(p.original.is_none());
            }
        }
    }
}

#[test]
fn reject_wrong_page_or_ambiguous_original() {
    let mut config: Value = serde_json::from_str(include_str!("post.json")).unwrap();
    let parse = |config: &Value, id, page| {
        let mut parser = Parser::for_session();
        parser.write(script(config).as_bytes()).unwrap();
        parser.finish_post(id, page)
    };
    assert!(parse(&config, 99, 1).is_err());
    assert!(parse(&config, 123, 2).is_err());
    config["postData"]["comments"][0]["floorIndex"] = json!(0);
    assert!(parse(&config, 123, 1).is_err());
}

#[test]
fn empty_search_pagination() {
    let config = script(&json!({"allCategory":[],"commmentPerPage":20}));
    for (href, total) in [
        ("/page-4", 4),
        ("/categories/general/page-4", 4),
        ("/search?q=test&amp;page=4", 4),
        ("/search?page=4&amp;q=test", 4),
        ("#", 3),
        ("", 3),
        ("/page-3", 3),
        ("/search?page=2", 3),
    ] {
        let html = format!(
            r#"{config}<div class="pager"><span class="pager-cur">3</span><span class="pager-prev"><a href="/page-2">prev</a></span><span class="pager-next"><a href="{href}">next</a></span></div>"#
        );
        let mut parser = Parser::new();
        parser.write(html.as_bytes()).unwrap();
        let page = parser.finish().unwrap();
        assert!(page.posts.is_empty());
        assert!(page.has_prev);
        assert_eq!((page.current, page.total), (3, total));
    }
}
