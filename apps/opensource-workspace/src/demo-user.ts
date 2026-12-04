import { defineStore } from 'pinia'
import { store } from '@/store'
export const useUserStore=defineStore('workspace-demo-user',{
 state:()=>({permissions:new Set(['*:*:*']),roles:['super_admin'],isSetUser:true,
 user:{id:1,nickname:'林晓',avatar:'./workspace-avatar.svg',deptId:1}}),
 getters:{getPermissions:s=>s.permissions,getRoles:s=>s.roles,getUser:s=>s.user,getIsSetUser:s=>s.isSetUser}
})
export const useUserStoreWithOut=()=>useUserStore(store)
export const getSessionEpoch=()=>0
export const isCurrentSession=()=>true
