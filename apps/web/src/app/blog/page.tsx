import { PageHeader, PageSection, PageWrapper } from "@/components/ui";
import { BlogPageContent } from "@/features/blog";

export default function Blog() {
  return (
    <PageWrapper>
      <PageHeader iconName="BookOpen" title="Blog Posts" />

      <PageSection>
        <div className="content-section">
          <BlogPageContent />
        </div>
      </PageSection>
    </PageWrapper>
  );
}
