use base64::{Engine, engine::general_purpose::STANDARD};
use seekmate_core::{Page, Parser, Viewer, posts_url};

fn fixture(user: &str) -> String {
    let config = format!(
        r#"{{{user}"allCategory":[{{"cn_text":"日常","key":"general"}}],"commmentPerPage":20,"enableCustomedStyle":false}}"#
    );
    include_str!("list.html").replace("CONFIG", &STANDARD.encode(config))
}

fn parse(html: &str, size: usize) -> Result<Page, &'static str> {
    let mut parser = Parser::new();
    for chunk in html.as_bytes().chunks(size) {
        parser.write(chunk)?;
    }
    parser.finish()
}

#[test]
fn list_is_independent_of_chunk_boundaries() {
    let html = fixture(r#""user":{"member_id":42},"#);
    let page = parse(&html, html.len()).unwrap();
    assert_eq!(page.viewer, Viewer::Member(42));
    assert_eq!(
        (page.current, page.total, page.has_prev, page.page_size),
        (2, 100, true, 20)
    );
    assert_eq!(page.categories[0].slug, "general");
    assert_eq!(page.posts.len(), 2);
    let p = &page.posts[0];
    assert_eq!(
        (
            p.id,
            p.author.uid,
            p.last_commenter.uid,
            p.views,
            p.comments
        ),
        (123, 45, 67, 351, 12)
    );
    assert_eq!(p.title, "中文 🦀 & 😀");
    assert_eq!(p.author.name, "Alice");
    assert_eq!(p.last_commenter.name, "Bob");
    assert_eq!(p.category, page.categories[0]);
    assert_eq!(p.last_time, 1767225600000);
    assert!(p.pinned && p.award && p.locked);
    let second = &page.posts[1];
    assert_eq!((second.id, second.author.uid, second.views), (789, 33, 0));
    assert!(!second.pinned && !second.locked && !second.award);
    for size in [1, 7, 64, 1024] {
        assert_eq!(parse(&html, size).unwrap(), page);
    }
    let mut parser = Parser::new();
    let mut rest = html.as_bytes();
    let mut seed = 42u32;
    while !rest.is_empty() {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        let (chunk, tail) = rest.split_at((seed as usize % 93 + 1).min(rest.len()));
        parser.write(chunk).unwrap();
        rest = tail;
    }
    assert_eq!(parser.finish().unwrap(), page);
}

#[test]
fn identity_and_pagination() {
    let html = fixture(r#""user":null,"#).replace("..100", "");
    let page = parse(&html, 29).unwrap();
    assert_eq!(page.viewer, Viewer::Guest);
    assert_eq!(page.total, 3);
    for (href, total) in [("/search?q=a&amp;page=4", 4), ("#", 2), ("/page-1", 2)] {
        assert_eq!(
            parse(&html.replace("/categories/general/page-3", href), 11)
                .unwrap()
                .total,
            total
        );
    }
    assert_eq!(parse(&fixture(""), 32).unwrap().viewer, Viewer::Unknown);
    assert_eq!(
        parse(&fixture(r#""user":{},"#), 32).unwrap().viewer,
        Viewer::Unknown
    );
}

#[test]
fn top_and_bottom_pagers_do_not_join_digits() {
    let pager = r#"<div class="pager">
        <a class="pager-prev" href="/page-1">prev</a>
        <a class="pager-pos pager-cur" href="/page-2">2</a>
        <a class="pager-pos" href="/page-100"><span class="ellipsis">..</span>100</a>
        <a class="pager-next" href="/page-3">next</a>
    </div>"#;
    let html = fixture("");
    let (head, _) = html.split_once(r#"<div class="pager">"#).unwrap();
    let page = parse(&format!("{head}{pager}{pager}</body></html>"), 1).unwrap();
    assert_eq!((page.current, page.total, page.has_prev), (2, 100, true));
}

fn verify(html: &str) -> Viewer {
    let mut parser = Parser::for_session();
    for chunk in html.as_bytes().chunks(3) {
        if parser.write(chunk).is_err() {
            return Viewer::Unknown;
        }
    }
    parser.finish_viewer().unwrap_or_default()
}

#[test]
fn verification_uses_only_the_unique_valid_config() {
    let guest = fixture(r#""user":null,"#);
    let member = fixture(r#""user":{"member_id":42},"#);
    assert_eq!(verify(&guest), Viewer::Guest);
    assert_eq!(verify(&member), Viewer::Member(42));
    assert_eq!(verify(&fixture("")), Viewer::Unknown);
    for user in [
        r#""user":{},"#,
        r#""user":{"member_id":0},"#,
        r#""user":{"member_id":"42"},"#,
        r#""user":null,"user":null,"#,
    ] {
        assert_eq!(verify(&fixture(user)), Viewer::Unknown);
    }
    assert_eq!(verify(&format!("{guest}{member}")), Viewer::Unknown);
    assert_eq!(
        verify(r#"<div id="temp-script">user: null</div>"#),
        Viewer::Unknown
    );
    assert_eq!(
        verify("<script id=temp-script>e30=</script>"),
        Viewer::Unknown
    );
    assert_eq!(
        verify(&member.replace("第二条", &"x".repeat(17000))),
        Viewer::Member(42)
    );
}

#[test]
fn invalid_or_oversized_pages_fail() {
    for html in [
        "<html>challenge</html>",
        "<script id=temp-script>e30=</script>",
        "<script id=temp-script>?</script>",
        &fixture("").repeat(2),
        &fixture("").replace("第二条", &"x".repeat(17000)),
    ] {
        assert!(parse(html, 1024).is_err());
    }
    assert!(Parser::new().write(&vec![0; (8 << 20) + 1]).is_err());
}

#[test]
fn only_construct_trusted_list_urls() {
    assert_eq!(
        posts_url(2., "replyTime", "").unwrap(),
        "https://www.nodeseek.com/page-2?sortBy=replyTime"
    );
    assert_eq!(
        posts_url(1., "postTime", "general").unwrap(),
        "https://www.nodeseek.com/categories/general/page-1"
    );
    for page in [0., -1., f64::NAN, 1.5, f64::INFINITY] {
        assert!(posts_url(page, "postTime", "").is_err());
    }
    for slug in ["../", "a?b", "//x", "a%2fb"] {
        assert!(posts_url(1., "replyTime", slug).is_err());
    }
    assert!(posts_url(1., "other", "").is_err());
}
