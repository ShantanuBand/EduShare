import { useState, useEffect } from "react";
import { useListBookmarks } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { ResourceCard, ResourceCardSkeleton } from "@/components/resource-card";
import { Bookmark, Library, FolderPlus, Trash2, Folder } from "lucide-react";
import { Link } from "wouter";
import { Button, Input } from "@/components/ui-elements";
import { useToast } from "@/hooks/use-toast";

export default function BookmarksPage() {
  const { data: bookmarks, isLoading } = useListBookmarks();
  const [folders, setFolders] = useState([]);
  const [activeFolderId, setActiveFolderId] = useState("all");
  const [newFolderName, setNewFolderName] = useState("");
  const { toast } = useToast();

  const loadFolders = () => {
    fetch("/api/bookmarks/folders", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => Array.isArray(data) && setFolders(data))
      .catch(() => {});
  };

  useEffect(() => {
    loadFolders();
  }, []);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const res = await fetch("/api/bookmarks/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      if (res.ok) {
        setNewFolderName("");
        loadFolders();
        toast({ title: "Folder created" });
      }
    } catch {}
  };

  const handleDeleteFolder = async (folderId) => {
    try {
      await fetch(`/api/bookmarks/folders/${folderId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (activeFolderId === String(folderId)) setActiveFolderId("all");
      loadFolders();
    } catch {}
  };

  const filteredBookmarks = (bookmarks || []).filter((b) =>
    activeFolderId === "all" ? true : String(b.folderId || "") === activeFolderId,
  );

  return (
    <Layout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#CDD9E5] flex items-center gap-3">
            <div className="p-2.5 bg-[#22272E] border border-[#444C56] text-[#E3B341] rounded-lg">
              <Bookmark className="w-5 h-5" />
            </div>
            Your Bookmarks & Folders
          </h1>
          <p className="text-sm text-[#768390] mt-1.5">
            Organize saved notes and question papers into subject folders.
          </p>
        </div>

        <form onSubmit={handleCreateFolder} className="flex gap-2 w-full sm:w-auto">
          <Input
            placeholder="New folder name..."
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            className="h-9 sm:w-48"
          />
          <Button type="submit" size="sm" variant="outline">
            <FolderPlus className="w-4 h-4 mr-1.5 text-[#3FB950]" />
            Add
          </Button>
        </form>
      </div>

      {/* Folder Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setActiveFolderId("all")}
          className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
            activeFolderId === "all"
              ? "bg-[#539BF5]/15 border-[#539BF5] text-[#539BF5]"
              : "bg-[#22272E] border-[#444C56] text-[#ADBAC7] hover:bg-[#2D333B]"
          }`}
        >
          All ({bookmarks?.length || 0})
        </button>
        {folders.map((f) => (
          <div
            key={f.id}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              activeFolderId === String(f.id)
                ? "bg-[#539BF5]/15 border-[#539BF5] text-[#539BF5]"
                : "bg-[#22272E] border-[#444C56] text-[#ADBAC7] hover:bg-[#2D333B]"
            }`}
          >
            <button onClick={() => setActiveFolderId(String(f.id))} className="flex items-center gap-1.5 cursor-pointer">
              <Folder className="w-3.5 h-3.5" />
              {f.name}
            </button>
            <button
              onClick={() => handleDeleteFolder(f.id)}
              title="Delete folder"
              aria-label="Delete folder"
              className="ml-1 text-[#768390] hover:text-[#F47067] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <ResourceCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredBookmarks.length === 0 ? (
        <div className="text-center py-20 bg-[#22272E] rounded-lg border border-dashed border-[#444C56]">
          <div className="w-14 h-14 bg-[#2D333B] border border-[#444C56] rounded-full flex items-center justify-center mx-auto mb-4">
            <Library className="w-6 h-6 text-[#539BF5]" />
          </div>
          <h3 className="text-lg font-semibold text-[#CDD9E5] mb-1.5">No bookmarks here</h3>
          <p className="text-sm text-[#768390] max-w-md mx-auto mb-6 px-4">
            Save important notes, papers, and files by clicking the bookmark icon on any resource.
          </p>
          <Link href="/">
            <Button size="lg">Explore Resources</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBookmarks.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      )}
    </Layout>
  );
}
