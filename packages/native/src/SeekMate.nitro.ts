import type { HybridObject } from "react-native-nitro-modules";

export interface Category {
	nameZh: string;
	slug: string;
}

export interface Author {
	uid: number;
	name: string;
}

export interface Post {
	id: number;
	title: string;
	author: Author;
	views: number;
	commentsCount: number;
	isPinned: boolean;
	isLocked: boolean;
	isAward: boolean;
	isBlocked: boolean;
	isAnnouncement: boolean;
	lastCommenter: Author;
	lastCommentTime: number;
	category: Category;
}

export interface Pagination {
	currentPage: number;
	totalPages: number;
	hasNext: boolean;
	hasPrev: boolean;
	pageSize: number;
}

export interface PageData {
	viewerId?: number | null;
	categories: Category[];
	posts: Post[];
	pagination: Pagination;
}

export interface User {
	uid: number;
	name: string;
	rank: number;
	createdAt: number;
	coinCount: number;
	stardustCount: number;
	postCount: number;
	commentCount: number;
	favoriteCount?: number;
	followingCount: number;
	followerCount: number;
}

export interface Attendance {
	coins: number;
}

export interface NotificationCount {
	unreadCount: number;
}

export interface Interactions {
	upvoteCount: number;
	isUpvoted: boolean;
	downvoteCount: number;
	isDownvoted: boolean;
	appreciationCount: number;
	isAppreciated: boolean;
	favoriteCount: number;
	isFavorited: boolean;
}

export interface Comment {
	id: number;
	floor: number;
	author: Author;
	contentMarkdown: string;
	createdAt: number;
	isHot: boolean;
	isPinned: boolean;
	isBlocked: boolean;
	isPoster: boolean;
	interactions: Interactions;
}

export interface PostPageData {
	viewerId?: number | null;
	id: number;
	commentId?: number;
	title: string;
	contentMarkdown: string;
	createdAt: number;
	updatedAt?: number;
	author: Author;
	category: Category;
	comments: Comment[];
	pagination: Pagination;
	interactions: Interactions;
}

export type SessionStatus = "authenticated" | "guest" | "mismatch" | "unknown";

export interface NativeSession {
	generation: number;
	status: SessionStatus;
	userId?: number;
	cleanupFailed: boolean;
}

// Each request has its own cancellation handle, but all share the WebView session.
export interface SeekMate extends HybridObject<{ android: "c++" }> {
	getPosts(page: number, sort: string, category: string): Promise<PageData>;
	searchPosts(keyword: string, page: number): Promise<PageData>;
	getPost(postId: number, page: number): Promise<PostPageData>;
	getUser(uid: number): Promise<User>;
	getCategories(): Promise<Category[]>;
	getUnreadCount(): Promise<NotificationCount>;
	getAttendance(): Promise<Attendance | null>;
	checkIn(random: boolean): Promise<void>;
	setCollection(postId: number, action: string): Promise<void>;
	upvote(commentId: number): Promise<void>;
	appreciate(commentId: number): Promise<void>;
	blockMember(name: string): Promise<void>;
	createComment(postId: number, content: string): Promise<void>;
	createPost(
		title: string,
		content: string,
		category: string,
		rank: number,
	): Promise<void>;
	cancel(): void;
	session(): NativeSession;
	verifySession(expectedUserId?: number): Promise<NativeSession>;
	signOut(): Promise<void>;
}
