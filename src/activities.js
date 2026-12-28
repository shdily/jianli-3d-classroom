// The full catalogue is for offline audit, never the browser entry point.
import {activities as primary} from './activities/primary.js'
import {activities as middle} from './activities/middle.js'
import {activities as high} from './activities/high.js'
import {activities as college} from './activities/college.js'
export const activities=[...primary,...middle,...high,...college]
