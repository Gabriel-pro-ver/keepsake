import { local } from './local'
import { supa, sb } from './supa'
export const backend = sb ? supa : local
