/// <reference path="../pb_data/types.d.ts" />
// Rebrand: plugin_versions.streamKitVersion -> cuesparkVersion
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_4829103847")
  const field = collection.fields.getById("text9384726104")
  if (field && field.name === "streamKitVersion") {
    field.name = "cuesparkVersion"
    app.save(collection)
  }
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4829103847")
  const field = collection.fields.getById("text9384726104")
  if (field && field.name === "cuesparkVersion") {
    field.name = "streamKitVersion"
    app.save(collection)
  }
})
