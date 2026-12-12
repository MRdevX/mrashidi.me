"use client";

import { BlogPostsSection } from "./BlogPostsSection";
import { useBlogData } from "./useBlogData";

export function BlogPageContent() {
  const { posts, totalPages, currentPage, isLoading, error, setPage, mutate } = useBlogData(6);

  return (
    <BlogPostsSection
      posts={posts}
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={setPage}
      isLoading={isLoading}
      error={error}
      onRetry={() => void mutate()}
    />
  );
}
