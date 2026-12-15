// Register before awaiting WASM so the first posted batch is never lost.

self.onmessage = async ({ data }) => {
  try {
    const { validateCatalog } = await import("./validation.js")
    self.postMessage({
      report: await validateCatalog(data.cases, data.defaults),
    })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
