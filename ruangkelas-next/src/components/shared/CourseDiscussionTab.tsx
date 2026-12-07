"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { AuthUser, DiscussionPostItem, Role } from "@/types/lms";

interface Props {
  courseId: string;
  courseTitle: string;
  currentUser: AuthUser;
  posts: DiscussionPostItem[];
  canModerate: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

function AuthorRoleTag({ role }: { role: Role }) {
  if (role === "guru") {
    return <span className="px-1.5 py-0.5 rounded-[5px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">Guru</span>;
  }
  if (role === "admin") {
    return <span className="px-1.5 py-0.5 rounded-[5px] bg-[#1c3529] text-[#f7e49c] font-bold text-[10px]">Admin</span>;
  }
  return <span className="px-1.5 py-0.5 rounded-[5px] bg-[#eaecf5] text-[#3f467a] font-bold text-[10px]">Siswa</span>;
}

export function CourseDiscussionTab({
  courseId,
  courseTitle,
  currentUser,
  posts,
  canModerate,
  onRefresh,
  onToast,
}: Props) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  async function handleCreatePost() {
    if (!title.trim() || !content.trim()) {
      onToast("Judul topik dan isi diskusi wajib diisi.");
      return;
    }
    setCreating(true);
    try {
      await apiFetch(`/api/courses/${encodeURIComponent(courseId)}/discussions`, {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), content: content.trim() }),
      });
      setTitle("");
      setContent("");
      await onRefresh();
      onToast("Topik diskusi dipublikasikan!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal membuat diskusi.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSendReply(postId: string) {
    const text = (replyDrafts[postId] || "").trim();
    if (!text) {
      onToast("Tulis balasan terlebih dahulu.");
      return;
    }
    setSendingReplyId(postId);
    try {
      await apiFetch(`/api/discussions/${encodeURIComponent(postId)}/replies`, {
        method: "POST",
        body: JSON.stringify({ content: text }),
      });
      setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengirim balasan.");
    } finally {
      setSendingReplyId(null);
    }
  }

  async function handleToggleFlag(post: DiscussionPostItem, field: "isPinned" | "isResolved") {
    try {
      await apiFetch(`/api/discussions/${encodeURIComponent(post.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: !post[field] }),
      });
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal memperbarui status diskusi.");
    }
  }

  async function handleDeletePost(postId: string) {
    if (!confirm("Hapus topik diskusi ini beserta seluruh balasannya?")) return;
    try {
      await apiFetch(`/api/discussions/${encodeURIComponent(postId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Diskusi dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus diskusi.");
    }
  }

  async function handleDeleteReply(replyId: string) {
    if (!confirm("Hapus balasan ini?")) return;
    try {
      await apiFetch(`/api/discussions/replies/${encodeURIComponent(replyId)}`, { method: "DELETE" });
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus balasan.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Form Buat Topik Baru */}
      <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
        <div>
          <p className="font-bold text-[11px] tracking-[0.8px] text-[#214a38] uppercase">MULAI DISKUSI BARU</p>
          <p className="text-[12px] text-[#56635b] mt-0.5">
            Ajukan pertanyaan atau bahas materi di kelas {courseTitle}. Pesan muncul realtime untuk semua anggota kelas.
          </p>
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Judul topik (misal: Tanya soal Grid 12 kolom di Modul 2)"
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] font-semibold text-[#1e2c25] placeholder-[#56635b] focus:outline-none focus:border-[#214a38]"
        />
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tulis pertanyaan, pendapat, atau catatan diskusimu di sini..."
          className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] px-3.5 py-2.5 text-[13px] text-[#1e2c25] placeholder-[#56635b] focus:outline-none focus:border-[#214a38]"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={creating}
            onClick={handleCreatePost}
            className="px-4 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] transition-colors cursor-pointer"
          >
            {creating ? "Mengirim..." : "Buat Topik Diskusi"}
          </button>
        </div>
      </section>

      {/* Daftar Thread */}
      <div className="flex flex-col gap-4">
        {posts.length > 0 ? (
          posts.map((post) => {
            const canDeletePost = canModerate || post.authorId === currentUser.id;
            return (
              <article
                key={post.id}
                className={`bg-[#fffdf8] border rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3.5 ${
                  post.isPinned ? "border-[#214a38]/50 ring-1 ring-[#214a38]/10" : "border-[#dfd9c7]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-[9px] bg-[#f3efe2] border border-[#dfd9c7] text-[#214a38] font-bold text-[13px] flex items-center justify-center shrink-0">
                      {post.authorName.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.isPinned && (
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#faecd6] text-[#8a541e] font-bold text-[10px]">
                            Disematkan
                          </span>
                        )}
                        {post.isResolved && (
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">
                            ✓ Terjawab
                          </span>
                        )}
                        <span className="font-bold text-[13px] text-[#1e2c25]">{post.authorName}</span>
                        <AuthorRoleTag role={post.authorRole} />
                        <span className="text-[11px] text-[#56635b]">· {post.createdAt}</span>
                      </div>
                      <h3 className="font-bold text-[16px] text-[#1e2c25] mt-1">{post.title}</h3>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canModerate && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(post, "isPinned")}
                          className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[11px] font-bold text-[#56635b] cursor-pointer"
                        >
                          {post.isPinned ? "Lepas Pin" : "Pin"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(post, "isResolved")}
                          className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] hover:bg-[#e5efe7] text-[11px] font-bold text-[#214a38] cursor-pointer"
                        >
                          {post.isResolved ? "Buka Kembali" : "Tandai Terjawab"}
                        </button>
                      </>
                    )}
                    {canDeletePost && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="px-2.5 py-1 rounded-[7px] border border-rose-200 hover:bg-rose-50 text-[11px] font-bold text-rose-700 cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[13px] leading-[1.6] text-[#1e2c25] whitespace-pre-line">{post.content}</p>

                {/* Balasan */}
                <div className="pt-3 border-t border-[#dfd9c7] flex flex-col gap-2.5">
                  <p className="text-[11px] font-bold text-[#56635b] uppercase tracking-[0.5px]">
                    {post.replies.length} Balasan
                  </p>

                  {post.replies.map((rep) => {
                    const canDeleteRep = canModerate || rep.authorId === currentUser.id;
                    return (
                      <div
                        key={rep.id}
                        className={`p-3 rounded-[10px] border text-[13px] flex items-start justify-between gap-2 ${
                          rep.authorRole === "guru"
                            ? "bg-[#f3efe2] border-[#214a38]/25"
                            : "bg-[#f3efe2] border-[#dfd9c7]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[12px] text-[#1e2c25]">{rep.authorName}</span>
                            <AuthorRoleTag role={rep.authorRole} />
                            <span className="text-[10px] text-[#56635b]">· {rep.createdAt}</span>
                          </div>
                          <p className="text-[13px] text-[#1e2c25] mt-1 whitespace-pre-line">{rep.content}</p>
                        </div>
                        {canDeleteRep && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReply(rep.id)}
                            className="text-[10px] font-bold text-rose-700 hover:underline shrink-0 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ""}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendReply(post.id);
                        }
                      }}
                      placeholder="Tulis balasan untuk topik ini..."
                      className="flex-1 min-w-0 rounded-[9px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[12px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
                    />
                    <button
                      type="button"
                      disabled={sendingReplyId === post.id}
                      onClick={() => handleSendReply(post.id)}
                      className="px-3.5 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      Balas
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
            Belum ada topik diskusi di kelas ini. Jadilah yang pertama memulai diskusi!
          </div>
        )}
      </div>
    </div>
  );
}
