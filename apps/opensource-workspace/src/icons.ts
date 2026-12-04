import { addCollection, iconLoaded } from '@iconify/vue'
import ep from '@iconify/json/json/ep.json'
import mdi from '@iconify/json/json/mdi.json'
import fa from '@iconify/json/json/fa.json'
import fas from '@iconify/json/json/fa-solid.json'
addCollection(ep); addCollection(mdi);addCollection(fa);addCollection(fas)
export const isOfflineIcon=true
export const isIconAvailable=(name?:string)=>!!name&&iconLoaded(name)
export const warnUnavailableIcon=()=>{}
