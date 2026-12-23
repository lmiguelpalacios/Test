export { foldSearchLoose, foldSearchText, searchTokens, snippetAround } from './normalize'
export { searchDocuments, scoreDocument } from './rank'
export { buildLernenSearchIndex, lernenSearchIndex, searchLernen } from './lernenIndex'
export {
  buildUebenSearchIndex,
  searchUeben,
  serializeSearchIndex,
  uebenSearchIndex,
} from './uebenIndex'
export {
  SEARCH_RESULT_LIMIT,
  UEBEN_SPOILER_KEYS,
  type SearchDocument,
  type SearchHit,
  type SearchSurface,
} from './types'
