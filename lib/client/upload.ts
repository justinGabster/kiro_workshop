import { SUPABASE_KEY } from "@/lib/env";

// Uploads a Blob to a Storage signed upload URL, the same way supabase-js does, but with
// XMLHttpRequest so the editor can show progress. The URL only allows this one path.
export function uploadToSignedUrl(signedUrl: string, blob: Blob, onProgress?: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", blob);

    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("apikey", SUPABASE_KEY);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(xhr.status === 413 ? "That file is too big." : "The upload failed."));
    };
    xhr.onerror = () => reject(new Error("The upload failed. Check your connection."));
    xhr.ontimeout = () => reject(new Error("The upload took too long."));
    xhr.timeout = 5 * 60 * 1000;
    xhr.send(form);
  });
}
