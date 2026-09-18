/**
 * Max plain-text length for a post (HTML stripped before measuring).
 * Shared by the composer/edit UI (counter + submit gate) and the server
 * actions (createPost / updatePost enforcement) so the two can never drift.
 */
export const POST_MAX = 10000;
