const { contextBridge, ipcRenderer, webFrame } = require('electron');

webFrame.setZoomLevel(0);
webFrame.setVisualZoomLevelLimits(1, 1);

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld(
  'electronAPI', {
  searchYoutube: (query) => ipcRenderer.invoke('search-youtube', query),
  searchYoutubePlaylists: (query) => ipcRenderer.invoke('search-youtube-playlists', query),
  getAlbumTracks: (title, artist) => ipcRenderer.invoke('get-album-tracks', { title, artist }),
  getCollectionTracks: (id) => ipcRenderer.invoke('get-collection-tracks', id),
  getArtistImage: (name) => ipcRenderer.invoke('get-artist-image', name),
  getYtStream: (url) => ipcRenderer.invoke('get-yt-stream', url),
  getLyrics: (title, artist) => ipcRenderer.invoke('get-lyrics', title, artist)
}
)
