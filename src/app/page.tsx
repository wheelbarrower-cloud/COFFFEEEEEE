import { Header } from "@/components/Header";
import { PostCard } from "@/components/PostCard";
import { posts } from "@/lib/sample-data";

export default function FeedPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-md">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </main>
    </>
  );
}
