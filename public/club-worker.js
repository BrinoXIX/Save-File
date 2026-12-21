self.addEventListener('push',event=>{
 const data=event.data?.json()||{}
 event.waitUntil(self.registration.showNotification(data.title||'SaveFile',{
  body:data.body||'Your collection is ready.',icon:data.route==='#screenfile'?'/screenfile-192.png':'/savefile-192.png',
  tag:'savefile-club',data:data.route||'#dashboard'
 }))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 const route=event.notification.data
 const url=self.location.origin+'/'+(/^#(blogs\/[a-f0-9-]+|updates|games|screenfile|dashboard)$/.test(route)?route:'#dashboard')
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{
  const w=windows.find(w=>w.url.startsWith(self.location.origin+'/'))
  if(w){await w.focus();w.postMessage({route:new URL(url).hash});return}
  await self.clients.openWindow(url)
 }))
})
