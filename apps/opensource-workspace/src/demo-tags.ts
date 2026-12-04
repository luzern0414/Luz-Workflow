import { useRouter } from 'vue-router'
export const useTagsView=()=>{
 const router=useRouter()
 return {setTitle:()=>{},closeCurrent:()=>router.back(),closeAll:()=>router.back(),closeOther:()=>{},closeLeft:()=>{},closeRight:()=>{},refreshPage:()=>router.go(0)}
}
