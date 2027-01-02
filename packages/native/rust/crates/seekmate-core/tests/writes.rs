use seekmate_core::{api::Body, writes::*};
use serde_json::{Value, json};

fn assert_post(request: WriteRequest, path: &str, csrf: bool, expected: Value) {
    assert_eq!(request.url, format!("https://www.nodeseek.com/api/{path}"));
    assert_eq!(request.csrf, csrf);
    assert_eq!(
        serde_json::from_slice::<Value>(&request.payload).unwrap(),
        expected
    );
}

#[test]
fn write_contracts() {
    for random in [true, false] {
        let request = check_in(random);
        assert_eq!(
            request.url,
            format!("https://www.nodeseek.com/api/attendance?random={random}")
        );
        assert!(!request.csrf && request.payload.is_empty());
    }
    for action in ["add", "remove"] {
        assert_post(
            set_collection(42., action).unwrap(),
            "statistics/collection",
            false,
            json!({"postId":42,"action":action}),
        );
    }
    let reaction = json!({"commentId":7,"action":"add"});
    assert_post(
        upvote(7.).unwrap(),
        "statistics/upvote",
        false,
        reaction.clone(),
    );
    assert_post(appreciate(7.).unwrap(), "statistics/like", false, reaction);
    assert_post(
        block_member("用户").unwrap(),
        "block-list/add",
        false,
        json!({"block_member_name":"用户"}),
    );
    let text = "中文 😀\n\"\\";
    assert_post(
        create_comment(42., &format!("  {text}  ")).unwrap(),
        "content/new-comment",
        true,
        json!({"postId":42,"mode":"new-comment","content":text}),
    );
    for rank in [0, 6, 255] {
        assert_post(
            create_post("标题", text, "daily", rank as f64).unwrap(),
            "content/new-discussion",
            true,
            json!({"title":"标题","content":text,"category":"daily","rank":rank,"mode":"new-discussion"}),
        );
    }
}

#[test]
fn reject_invalid_writes() {
    for n in [0., -1., f64::NAN, f64::INFINITY, 1.5, 4294967296.] {
        assert!(upvote(n).is_err());
        assert!(appreciate(n).is_err());
        assert!(set_collection(n, "add").is_err());
        assert!(create_comment(n, "ok").is_err());
    }
    for rank in [-1., 0.5, 7., 254., 256., f64::NAN] {
        assert!(create_post("title", "text", "daily", rank).is_err());
    }
    assert!(create_post(" ", "text", "daily", 0.).is_err());
    assert!(create_post("title", "text", "../", 0.).is_err());
    assert!(create_comment(1., "\t").is_err());
    assert!(create_comment(1., &"a".repeat((512 << 10) + 1)).is_err());
    assert!(block_member("").is_err());
    assert!(set_collection(42., "toggle").is_err());
}

#[test]
fn upvote_errors_are_redacted_and_auth_still_triggers_review() {
    for (http, status, message, expected, review) in [
        (
            200,
            403,
            "不能给自己的评论点赞",
            "UPVOTE_SELF: Business error",
            false,
        ),
        (
            400,
            400,
            "24 小时内点赞数目不可以超过评论数目",
            "UPVOTE_QUOTA: HTTP error",
            false,
        ),
        (401, 403, "不能给自己点赞", "UPVOTE_AUTH: HTTP error", true),
        (200, 401, "private", "UPVOTE_AUTH: Business error", true),
        (200, 409, "private", "Business error", true),
    ] {
        let mut body = Body::default();
        body.push(
            &serde_json::to_vec(&json!({"success":false,"status":status,"message":message}))
                .unwrap(),
        )
        .unwrap();
        let result = body.upvote_failure(http).unwrap();
        assert_eq!(
            result,
            (format!("{expected}: HTTP {http}, status {status}"), review)
        );
        assert!(
            !body
                .failure(http, true, false)
                .unwrap()
                .0
                .contains("UPVOTE")
        );
    }
    let mut ok = Body::default();
    ok.push(br#"{"success":true}"#).unwrap();
    assert_eq!(ok.upvote_failure(200), None);
}

#[test]
fn writes_require_explicit_success_even_for_check_in() {
    for (http, raw, success) in [
        (200, r#"{"success":true,"message":"中文😀"}"#, true),
        (200, r#"{"success":false,"status":404}"#, false),
        (200, r#"{"success":"true"}"#, false),
        (200, r#"{"record":null}"#, false),
        (204, "", false),
        (200, "<html>challenge</html>", false),
        (307, r#"{"success":true}"#, false),
        (500, r#"{"success":true}"#, false),
    ] {
        let mut body = Body::default();
        for chunk in raw.as_bytes().chunks(1) {
            body.push(chunk).unwrap();
        }
        assert_eq!(body.failure(http, true, false).is_none(), success);
    }
    assert!(Body::default().push(&vec![0; (1 << 20) + 1]).is_err());
}
