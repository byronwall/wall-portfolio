type Downloads = { save: (f: { filename: string; data: Blob }) => Promise<unknown> };
/** A plain download, or the page host's own save where plain downloads are blocked. */
export async function save(filename: string, data: Blob): Promise<void | boolean> {
  const host = (window as unknown as { claude?: { use?: (n: string) => Promise<Downloads | null> } }).claude;
  if (host?.use) { const d = await host.use("downloads"); if (!d) throw new Error("Saving is off here. Copy the picture instead."); await d.save({ filename, data }); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
