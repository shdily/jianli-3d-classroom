// The full catalogue is for offline audit, never the browser entry point.
import {activities as primary} from './activities/primary-index.js'
import {activities as middle} from './activities/middle-index.js'
import {activities as high} from './activities/high-index.js'
import {activities as college} from './activities/college-index.js'
export const activities=[...primary,...middle,...high,...college]
