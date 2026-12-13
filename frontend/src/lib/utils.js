import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function getFileIconColor(fileType) {
  const type = (fileType || "").toUpperCase();
  if (type.includes("PDF"))
    return "bg-[#E5534B]/15 text-[#F47067] border-[#E5534B]/30";
  if (type.includes("PPT"))
    return "bg-[#C69026]/15 text-[#E3B341] border-[#C69026]/30";
  if (type.includes("DOC") || type.includes("WORD"))
    return "bg-[#539BF5]/15 text-[#539BF5] border-[#539BF5]/30";
  if (type.includes("XLS") || type.includes("EXCEL"))
    return "bg-[#3FB950]/15 text-[#3FB950] border-[#3FB950]/30";
  if (type.includes("IMG") || type.includes("PNG") || type.includes("JPG") || type.includes("IMAGE"))
    return "bg-[#986EE2]/15 text-[#B083F0] border-[#986EE2]/30";
  return "bg-[#2D333B] text-[#ADBAC7] border-[#444C56]";
}
