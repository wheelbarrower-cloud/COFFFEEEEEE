import { PostCard } from "@/components/PostCard";
import { posts } from "@/lib/sample-data";

export default function FeedPage() {
  return (
    <div className="h-full snap-y snap-mandatory overflow-y-auto">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}
