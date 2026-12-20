// Preview-only rendering. Cache the static scene when the camera, decks, and size are unchanged.
module.exports = src=>src
 .replace('k=14,n=12','k=5,n=12')
 .replace('sun=target(1280,1280)','sun=target(288,288)')
 .replace('let fbuf;', 'let fbuf,cached,viewKey;')
 .replace('pass(fbuf);G.disable(G.DEPTH_TEST);bg.use()', `
   const key=JSON.stringify([w,h,...cam.vp,S.decks,board,!!S.shell,S.yaw,i]);
   if(key!==viewKey){
   viewKey=key;
   if(!cached||cached.w!==w||cached.h!==h)cached=target(w,h);
   pass(cached);G.disable(G.DEPTH_TEST);bg.use()`)
 .replace("surface.use();surface.m('L',L);",`
   if(board&&S.decks?.length&&S.shell){
      G.depthMask(false);G.enable(G.BLEND);sphere.grids(S);G.depthMask(true);G.disable(G.BLEND)
   }
   }
   G.blit(cached.fb,w,h);G.viewport(0,0,w,h);G.enable(G.DEPTH_TEST);G.depthMask(true);G.disable(G.BLEND);
   surface.use();surface.m('L',L);`)
 .replace(/if\(board&&S\.decks\?\.length\)\{if\(S\.shell\)sphere\.grids\(S\);else drawDecks\(S\)\}[\s\S]*?G\.activeTexture\(G\.TEXTURE0\)/,'G.activeTexture(G.TEXTURE0)')
