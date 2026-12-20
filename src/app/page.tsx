"use client";

import { useCallback, useRef, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { posts } from "@/lib/sample-data";

// Endless feed: when the viewer gets close to the end, another round of posts is appended.
export default function FeedPage() {
  const [rounds, setRounds] = useState(2);
  const ref = useRef<HTMLDivElement>(null);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight * 3 >= el.scrollHeight) setRounds((r) => r + 1);
  }, []);

  return (
    <div ref={ref} onScroll={onScroll} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
      {Array.from({ length: rounds }).flatMap((_, round) =>
        posts.map((p) => <PostCard key={`${round}-${p.id}`} post={p} />),
      )}
    </div>
  );
}
