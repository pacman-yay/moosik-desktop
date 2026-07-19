import { app, BrowserWindow, ipcMain } from 'electron'
import ytdl from 'youtube-dl-exec'
import { searchYoutubeSongs, searchYoutubePlaylists, getAlbumTracks, getArtistImage } from './youtube-api.js'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

ipcMain.handle('get-lyrics', async (event, title, artist) => {
  try {
    const url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`
    const res = await fetch(url)
    if (!res.ok) return null
    return await res.json()
  } catch (error) {
    console.error("Lyrics fetch error:", error)
    return null
  }
})

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.js
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

let win

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    resizable: false,
    titleBarStyle: 'hidden', // Give it a modern, frameless vibe
    titleBarOverlay: {
      color: '#000000',
      symbolColor: '#ffffff'
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
    win.webContents.openDevTools()
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }

  win.webContents.on('before-input-event', (event, input) => {
    if (input.control && ['+', '-', '=', '_'].includes(input.key)) {
      event.preventDefault()
    }
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  ipcMain.handle('search-youtube', async (event, query) => {
    try {
      const results = await searchYoutubeSongs(query)
      return results.slice(0, 10)
    } catch (e) {
      console.error(e)
      return []
    }
  })

  ipcMain.handle('search-youtube-playlists', async (event, query) => {
    try {
      const results = await searchYoutubePlaylists(query)
      return results.slice(0, 15)
    } catch (e) {
      console.error(e)
      return []
    }
  })

  ipcMain.handle('get-album-tracks', async (event, { title, artist }) => {
    try {
      let query = `${artist} ${title} album`
      let playlists = await searchYoutubePlaylists(query)
      
      if (!playlists || playlists.length === 0) {
        query = `${artist} full album`
        playlists = await searchYoutubePlaylists(query)
      }
      
      if (playlists && playlists.length > 0) {
        const playlist = playlists[0]
        const albumData = await getAlbumTracks(playlist.id)
        if (albumData.tracks && albumData.tracks.length > 0) {
           return {
             title: albumData.title || playlist.title,
             artist: playlist.artist,
             tracks: albumData.tracks
           }
        }
      }
      return { title: null, tracks: [] }
    } catch (e) {
      console.error(e)
      return { title: null, tracks: [] }
    }
  })

  ipcMain.handle('get-artist-image', async (event, artistName) => {
    try {
      return await getArtistImage(artistName)
    } catch (e) {
      console.error(e)
      return null
    }
  })

  ipcMain.handle('get-collection-tracks', async (event, browseId) => {
    try {
      const collectionData = await getAlbumTracks(browseId)
      return collectionData
    } catch (e) {
      console.error(e)
      return { title: null, tracks: [] }
    }
  })

  ipcMain.handle('get-yt-stream', async (event, url) => {
    try {
      const streamUrl = await ytdl(url, {
        getUrl: true,
        format: 'bestaudio[ext=webm]/bestaudio'
      })
      return { success: true, url: streamUrl }
    } catch (e) {
      console.error(e)
      return { success: false }
    }
  })

  createWindow()
})
