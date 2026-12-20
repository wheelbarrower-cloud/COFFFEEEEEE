// The app's data layer. With Supabase keys set it talks to Supabase (api-live.ts); without them
// it runs the in-browser demo (demo/api.ts), so every screen works on a fresh checkout.
import * as live from "./api-live";
import * as demo from "./demo/api";
import { backendOn } from "./supabase";

export type * from "./types";
export { errorKey, rowToCafe } from "./api-live";

/** True when the app runs on demo data kept in this browser (no Supabase keys). */
export const demoMode = !backendOn;

const impl: Omit<typeof live, "errorKey" | "rowToCafe"> = backendOn ? live : demo;

export const {
  fetchFeedPage,
  fetchFollowingPage,
  fetchPostsByAuthor,
  fetchSavedPosts,
  setLike,
  setSave,
  fetchComments,
  addComment,
  deletePost,
  report,
  setBlock,
  setFollow,
  fetchProfileStats,
  fetchRelationship,
  fetchProfileByUsername,
  fetchCafes,
  fetchMyCafe,
  saveMyCafe,
  fetchMyVerification,
  requestVerification,
  fetchPendingVerifications,
  decideVerification,
  fetchReviews,
  addReview,
  uploadMedia,
  createPost,
  fetchOpenReports,
  moderate,
  fetchPost,
  fetchPostsByCafe,
  fetchCafe,
  fetchActiveChallenge,
  fetchRecentChallenges,
  fetchChallengeEntries,
  createChallenge,
  fetchNotifications,
  unreadCount,
  markAllRead,
  search,
  fetchBeanAverages,
  fetchStreak,
  updateMyProfile,
  suggestedPeople,
  fetchBlocked,
  exportMyData,
  savePushSubscription,
  forgetPushSubscription,
  deleteMyAccount,
} = impl;
