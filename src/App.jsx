import { useState, useEffect, useRef } from 'react'
import { Search, Library, Settings, Play, Pause, SkipBack, SkipForward, Volume2, Repeat, Shuffle, TrendingUp, Heart, Mic2, ListMusic, MoreVertical, PictureInPicture2, Maximize, Monitor, Disc, Plus, ChevronLeft, ChevronRight, User } from 'lucide-react'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import './App.css'

const CustomHomeIcon = ({ size = 24, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} xmlns="http://www.w3.org/2000/svg">
    <path d="M13.5 1.515a3 3 0 0 0-3 0L3 5.845a2 2 0 0 0-1 1.732V21a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6h4v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V7.577a2 2 0 0 0-1-1.732l-7.5-4.33z" />
  </svg>
);

const getHighResCover = (url) => {
  if (!url) return '';
  if (url.includes('googleusercontent.com') || url.includes('ggpht.com')) {
    // Only replace if it matches a known sizing parameter pattern (=w120... or =s68...)
    // This prevents accidentally stripping base64 padding (==) from the end of the URL
    if (url.match(/=[ws]\d+[^=]*$/)) {
      return url.replace(/=[ws]\d+[^=]*$/, "=s1000-c-k-c0x00ffffff-no-rj");
    } else if (!url.includes('=s1000')) {
      // If it has no sizing parameter but is a valid base64 ID without one, append it
      return url + "=s1000-c-k-c0x00ffffff-no-rj";
    }
  }
  return url;
};

const getTopArtists = (history) => {
  const counts = {};
  const covers = {};
  history.forEach(t => {
    if (!t.artist || t.artist === 'Unknown Artist') return;
    counts[t.artist] = (counts[t.artist] || 0) + 1;
    if (!covers[t.artist]) covers[t.artist] = t.cover;
  });
  
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .map(artist => ({
      artist,
      cover: covers[artist],
      playCount: counts[artist]
    }))
    .slice(0, 10);
};

const CarouselSection = ({ title, icon: Icon, children, style }) => {
  const scrollRef = useRef(null);

  const scrollLeft = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: -600, behavior: 'smooth' });
  };

  const scrollRight = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: 600, behavior: 'smooth' });
  };

  return (
    <div className="carousel-section" style={style}>
      <div className="section-header">
        <div className="section-header-title">
          <h2>{title}</h2>
          {Icon && <Icon size={28} strokeWidth={2.5} />}
        </div>
        <div className="carousel-arrows">
          <button onClick={scrollLeft} className="carousel-arrow"><ChevronLeft size={24} /></button>
          <button onClick={scrollRight} className="carousel-arrow"><ChevronRight size={24} /></button>
        </div>
      </div>
      <div className="card-grid" ref={scrollRef}>
        {children}
      </div>
    </div>
  );
};

function App() {
  const [activeTab, setActiveTab] = useState('home')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const searchContainerRef = useRef(null)
  const volumeRef = useRef(null)
  const lastFetchedArtist = useRef('')
  const [showVolumePopup, setShowVolumePopup] = useState(false)
  const [recentHistory, setRecentHistory] = useState([])
  const [featuredArtists, setFeaturedArtists] = useState([])
  const [searchHistory, setSearchHistory] = useState(() => JSON.parse(localStorage.getItem('moosik_search_history') || '[]'))
  const [discoveredAlbums, setDiscoveredAlbums] = useState([])
  const [activeCollection, setActiveCollection] = useState(null)
  
  const [likedAlbums, setLikedAlbums] = useState(() => JSON.parse(localStorage.getItem('moosik_liked') || '[]'))
  const [libraryItems, setLibraryItems] = useState(() => JSON.parse(localStorage.getItem('moosik_library') || '[]'))
  const [localPlaylists, setLocalPlaylists] = useState(() => JSON.parse(localStorage.getItem('moosik_playlists') || '[]'))
  
  const [showPlaylistModal, setShowPlaylistModal] = useState(false)
  const [showCollectionMenu, setShowCollectionMenu] = useState(false)
  
  const {
    isPlaying,
    progress,
    duration,
    volume,
    currentTrack,
    queue,
    playTrack,
    playCollection,
    addToQueue,
    playNext,
    playPrevious,
    togglePlay,
    seek,
    setVolume
  } = useAudioPlayer()

  const updateFeaturedArtists = async (history) => {
    const topArtists = getTopArtists(history);
    setFeaturedArtists(topArtists);
    if (!window.electronAPI) return;
    
    const cacheStr = localStorage.getItem('moosik_artist_covers') || '{}';
    const cache = JSON.parse(cacheStr);
    let cacheUpdated = false;
    let needsUpdate = false;
    
    const enriched = await Promise.all(topArtists.map(async (a) => {
      if (cache[a.artist]) {
        if (a.cover !== cache[a.artist]) needsUpdate = true;
        return { ...a, cover: cache[a.artist] };
      }
      try {
        const cover = await window.electronAPI.getArtistImage(a.artist);
        if (cover) {
          cache[a.artist] = cover;
          cacheUpdated = true;
          needsUpdate = true;
          return { ...a, cover };
        }
      } catch (err) {}
      return a;
    }));
    
    if (cacheUpdated) localStorage.setItem('moosik_artist_covers', JSON.stringify(cache));
    if (needsUpdate) setFeaturedArtists(enriched);
  };

  const toggleLikeAlbum = (collection) => {
    setLikedAlbums(prev => {
      const exists = prev.find(a => a.id === collection.id);
      let next = exists ? prev.filter(a => a.id !== collection.id) : [...prev, collection];
      localStorage.setItem('moosik_liked', JSON.stringify(next));
      return next;
    });
  }

  const toggleLibrary = (collection) => {
    setLibraryItems(prev => {
      const exists = prev.find(a => a.id === collection.id);
      let next = exists ? prev.filter(a => a.id !== collection.id) : [...prev, collection];
      localStorage.setItem('moosik_library', JSON.stringify(next));
      return next;
    });
  }

  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const name = formData.get('playlistName');
    if (name) {
      setLocalPlaylists(prev => {
        const next = [...prev, { id: 'local_' + Date.now(), title: name, tracks: activeCollection?.tracks || [] }];
        localStorage.setItem('moosik_playlists', JSON.stringify(next));
        return next;
      });
      setShowPlaylistModal(false);
      setShowCollectionMenu(false);
    }
  }

  const handleSearch = async (e, queryOverride = null) => {
    if (e) e.preventDefault();
    const queryToSearch = queryOverride !== null ? queryOverride : searchQuery;
    if (!queryToSearch.trim() || !window.electronAPI) return;
    
    setSearchQuery(queryToSearch);
    setSearchHistory(prev => {
      const next = [queryToSearch, ...prev.filter(item => item !== queryToSearch)].slice(0, 10);
      localStorage.setItem('moosik_search_history', JSON.stringify(next));
      return next;
    });
    
    setIsSearching(true)
    setShowDropdown(true)
    try {
      const results = await window.electronAPI.searchYoutube(queryToSearch)
      setSearchResults(results)
    } catch (e) {
      console.error(e)
    } finally {
      setIsSearching(false)
    }
  }

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (volumeRef.current && !volumeRef.current.contains(e.target)) {
        setShowVolumePopup(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])


  useEffect(() => {
    const fetchHomeData = async () => {
      if (!window.electronAPI) return;
      try {
        const historyStr = localStorage.getItem('moosik_history');
        const history = historyStr ? JSON.parse(historyStr) : [];
        
        let tQuery = 'trending music playlist';
        if (history.length > 0) {
          const recentArtist = history[0].artist;
          const recentTitle = history[0].title;
          
          try {
            const albumData = await window.electronAPI.getAlbumTracks(recentTitle, recentArtist);
            if (albumData && albumData.tracks && albumData.tracks.length > 0) {
              setDiscoveredAlbums(prev => {
                const albumArtist = albumData.artist || albumData.tracks[0]?.artist || recentArtist;
                const mappedTracks = albumData.tracks.map(t => ({
                  ...t,
                  artist: (t.artist === "Unknown Artist" || !t.artist) ? albumArtist : t.artist
                }));
                const newAlbum = {
                  title: albumData.title || 'Related Album',
                  artist: albumArtist,
                  cover: albumData.tracks[0]?.cover || history[0]?.cover,
                  tracks: mappedTracks
                };
                if (prev.some(a => a.title === newAlbum.title)) return prev;
                return [newAlbum, ...prev].slice(0, 10);
              });
            }
          } catch (err) {
            console.error("Initial album fetch error:", err);
          }
        }

        setRecentHistory(history.slice(0, 8));
        updateFeaturedArtists(history);
      } catch (e) {
        console.error("Failed to fetch home data", e);
      }
    };
    
    fetchHomeData();
  }, []);

  // Update history and refresh recommendations when a new track plays
  useEffect(() => {
    if (!currentTrack || !window.electronAPI) return;
    
    const historyStr = localStorage.getItem('moosik_history');
    let history = historyStr ? JSON.parse(historyStr) : [];
    
    // Add to front, remove duplicates
    history = history.filter(t => t.id !== currentTrack.id);
    history.unshift({ 
      id: currentTrack.id, 
      artist: currentTrack.artist, 
      title: currentTrack.title, 
      cover: currentTrack.cover 
    });
    if (history.length > 100) history = history.slice(0, 100);
    
    localStorage.setItem('moosik_history', JSON.stringify(history));
    setRecentHistory(history.slice(0, 8));
    updateFeaturedArtists(history);
    
    // Refresh the home screen contents silently in background
    const refreshData = async () => {
      try {
        const recentArtist = currentTrack.artist;
        
        try {
          const albumData = await window.electronAPI.getAlbumTracks(currentTrack.title, recentArtist);
          if (albumData && albumData.tracks && albumData.tracks.length > 0) {
            setDiscoveredAlbums(prev => {
              const newTitle = albumData.title || 'Related Album';
              // Check if we already have this album
              if (prev.find(a => a.title === newTitle)) return prev;
              
              const albumArtist = albumData.artist || albumData.tracks[0]?.artist || recentArtist;
              const mappedTracks = albumData.tracks.map(t => ({
                ...t,
                artist: (t.artist === "Unknown Artist" || !t.artist) ? albumArtist : t.artist
              }));

              const newAlbum = {
                title: newTitle,
                artist: albumArtist,
                cover: albumData.tracks[0]?.cover || currentTrack?.cover,
                tracks: mappedTracks
              };
              
              const next = [newAlbum, ...prev];
              return next.slice(0, 10); // keep up to 10 recent albums
            });
          }
        } catch (err) {
          console.error("Album fetch error:", err);
        }
      } catch(e) {
        console.error(e);
      }
    };
    
    refreshData();
  }, [currentTrack]);

  return (
    <div className="app-container">
      <div className="titlebar-drag-region"></div>
      
      <nav className="top-nav no-drag">
        <div className="top-nav-left">
          <div className="logo">MOOSIK</div>
        </div>
        
        <div className="top-nav-center">
          <button 
            className={`nav-home-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => { setActiveTab('home'); setSearchQuery(''); }}
            data-tooltip="Home"
          >
            <CustomHomeIcon size={24} color={activeTab === 'home' ? 'var(--text-primary)' : 'var(--text-secondary)'} />
          </button>
          <div className="search-container" ref={searchContainerRef}>
            <Search size={18} className="search-icon" />
            <form onSubmit={handleSearch} style={{ width: '100%', margin: 0 }}>
              <input 
                type="text" 
                className="search-input"
                placeholder="What do you want to listen to?"
                value={searchQuery}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value === '') setSearchResults([]);
                  setShowDropdown(true);
                }}
              />
            </form>
            
            {showDropdown && (searchResults.length > 0 || isSearching || (searchQuery === '' && searchHistory.length > 0)) && (
              <div className="search-dropdown">
                {isSearching ? (
                  <div className="search-dropdown-loading">Searching...</div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((result, i) => (
                    <div 
                      key={i} 
                      className="search-dropdown-item"
                      onClick={() => { 
                        playTrack(result); 
                        setSearchResults([]); 
                        setShowDropdown(false);
                      }}
                    >
                      <img src={getHighResCover(result.cover)} className="search-dropdown-cover" alt="" />
                      <div className="search-dropdown-info">
                        <div className="search-dropdown-title">{result.title}</div>
                        <div className="search-dropdown-artist">{result.artist} • {result.duration}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="search-dropdown-header" style={{ padding: '12px 16px 8px', fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Recent Searches
                    </div>
                    {searchHistory.map((item, i) => (
                      <div 
                        key={`history-${i}`} 
                        className="search-dropdown-item"
                        onClick={() => handleSearch(null, item)}
                        style={{ padding: '8px 16px', gap: '12px' }}
                      >
                        <Search size={16} color="var(--text-secondary)" />
                        <div className="search-dropdown-title" style={{ flex: 1, fontSize: '0.9rem' }}>{item}</div>
                        <button 
                          className="remove-history-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSearchHistory(prev => {
                              const next = prev.filter(h => h !== item);
                              localStorage.setItem('moosik_search_history', JSON.stringify(next));
                              return next;
                            });
                          }}
                          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          data-tooltip="Remove"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="top-nav-right">
          <button className="nav-icon-btn" style={{ padding: '8px', zIndex: 10 }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={18} color="var(--text-secondary)" />
            </div>
          </button>
        </div>
      </nav>

      <div className="main-content">
        <aside className="sidebar">
          <div className="sidebar-pill">
            <button className={`sidebar-icon ${activeTab === 'library' ? 'active' : ''}`} onClick={() => setActiveTab('library')} data-tooltip="Your Library"><Library size={24} /></button>
            {likedAlbums.map(album => (
              <div 
                key={`sidebar-liked-${album.id}`}
                className="sidebar-circle" 
                style={{ overflow: 'hidden', cursor: 'pointer', border: 'none', padding: 0 }}
                onClick={() => { setActiveCollection(album); setActiveTab('collection'); }}
                data-tooltip={album.title}
              >
                <img src={getHighResCover(album.cover)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
              </div>
            ))}
            {localPlaylists.map(playlist => (
              <div 
                key={`sidebar-local-${playlist.id}`}
                className="sidebar-circle" 
                style={{ overflow: 'hidden', cursor: 'pointer', border: 'none', padding: 0 }}
                onClick={() => { setActiveCollection(playlist); setActiveTab('collection'); }}
                data-tooltip={playlist.title}
              >
                <img src={getHighResCover(playlist.tracks[0]?.cover || "https://images.unsplash.com/photo-1493225457124-a1a2a5f5f92a?q=80&w=2070&auto=format&fit=crop")} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} alt="" />
              </div>
            ))}
            {likedAlbums.length + localPlaylists.length < 4 && [...Array(4 - (likedAlbums.length + localPlaylists.length))].map((_, i) => (
              <div key={`empty-${i}`} className="sidebar-circle"></div>
            ))}
          </div>
          <button className="sidebar-action-btn" data-tooltip="Create Playlist" onClick={() => setShowPlaylistModal(true)}>
            <Plus size={24} />
          </button>
        </aside>
        <main className="content-area no-drag">
          <div key={activeTab} className="screen-fade-in">
          {activeTab !== 'collection' && (
            <h1 className="header">
              {activeTab === 'home' && getGreeting()}
              {activeTab === 'search' && 'Search'}
              {activeTab === 'library' && 'Your Library'}
            </h1>
          )}
          

          {activeTab === 'home' && (
            <div className="home-content">
              {recentHistory.length > 0 && (
                <CarouselSection title="Jump Back In">
                  {recentHistory.map((track, i) => (
                    <div key={`recent-${i}`} className="track-card" onClick={() => playTrack(track)}>
                      {track.cover ? (
                        <img src={getHighResCover(track.cover)} className="track-cover" alt="" />
                      ) : (
                        <div className="track-cover" style={{ background: '#333' }}></div>
                      )}
                      <div className="track-title">{track.title}</div>
                      <div className="track-artist">{track.artist}</div>
                    </div>
                  ))}
                </CarouselSection>
              )}

              {featuredArtists.length > 0 && (
                <CarouselSection title="Featured Artists" style={{ marginTop: '48px' }}>
                  {featuredArtists.map((artist, i) => (
                    <div key={`artist-${i}`} className="track-card" onClick={async () => {
                      setActiveCollection({
                        id: `artist-${artist.artist}`,
                        title: artist.artist,
                        artist: 'Artist',
                        type: 'Artist',
                        cover: artist.cover,
                        tracks: null,
                        isLoading: true,
                      });
                      setActiveTab('collection');
                      
                      try {
                        const tracks = await window.electronAPI.searchYoutube(`${artist.artist} songs`);
                        setActiveCollection(prev => ({
                          ...prev,
                          tracks,
                          isLoading: false
                        }));
                      } catch (err) {
                        console.error(err);
                        setActiveCollection(prev => ({ ...prev, isLoading: false }));
                      }
                    }}>
                      {artist.cover ? (
                        <img src={getHighResCover(artist.cover)} className="track-cover" style={{ borderRadius: '50%' }} alt="" />
                      ) : (
                        <div className="track-cover" style={{ background: '#333', borderRadius: '50%' }}></div>
                      )}
                      <div className="track-title" style={{ textAlign: 'center', marginTop: '8px' }}>{artist.artist}</div>
                      <div className="track-artist" style={{ textAlign: 'center' }}>{artist.playCount} {artist.playCount === 1 ? 'play' : 'plays'}</div>
                    </div>
                  ))}
                </CarouselSection>
              )}

              {discoveredAlbums.length > 0 && (
                <CarouselSection title="Albums and Playlists" style={{ marginTop: '48px' }}>
                  {discoveredAlbums.map((item, i) => (
                    <div key={`album-${i}`} className="track-card" onClick={() => {
                      setActiveCollection(item);
                      setActiveTab('collection');
                    }}>
                      <img src={getHighResCover(item.cover)} className="track-cover" alt="" />
                      <div className="track-title">{item.title}</div>
                      <div className="track-artist">Album • {item.artist}</div>
                    </div>
                  ))}
                </CarouselSection>
              )}

            </div>
          )}

          {activeTab === 'collection' && activeCollection && (
            <div className="collection-view">
              <div className="collection-header">
                <img src={getHighResCover(activeCollection.cover)} className="collection-header-cover" alt="" />
                <div className="collection-info">
                  <div className="collection-type">{activeCollection.type || (activeCollection.tracks ? 'Collection' : 'Playlist')}</div>
                  <div className="collection-title">{activeCollection.title}</div>
                  <div className="collection-artist">{activeCollection.artist}</div>
                </div>
              </div>
              <div className="collection-controls">
                <button 
                  className="collection-play-btn" 
                  onClick={() => activeCollection.tracks?.length > 0 && playCollection(activeCollection.tracks)}
                >
                  <Play size={28} fill="#000" strokeWidth={0} style={{ marginLeft: '4px' }} />
                </button>
                <button className="bar-icon-btn" onClick={() => activeCollection.tracks?.length > 0 && playCollection(activeCollection.tracks, 0, true)}><Shuffle size={24} /></button>
                <button className="bar-icon-btn" onClick={() => toggleLikeAlbum(activeCollection)}><Heart size={24} fill={likedAlbums.find(a => a.id === activeCollection.id) ? 'currentColor' : 'none'} color={likedAlbums.find(a => a.id === activeCollection.id) ? 'var(--accent)' : 'currentColor'} /></button>
                <button className="bar-icon-btn" onClick={() => toggleLibrary(activeCollection)}><Plus size={24} color={libraryItems.find(a => a.id === activeCollection.id) ? 'var(--accent)' : 'currentColor'} /></button>
                <div style={{ position: 'relative' }}>
                  <button className="bar-icon-btn" onClick={() => setShowCollectionMenu(!showCollectionMenu)}><MoreVertical size={24} /></button>
                  {showCollectionMenu && (
                    <div className="dropdown-menu">
                       <div className="dropdown-item" onClick={() => { addToQueue(activeCollection.tracks); setShowCollectionMenu(false); }}>Add to queue</div>
                       <div className="dropdown-item" onClick={() => { setShowPlaylistModal(true); setShowCollectionMenu(false); }}>Add to playlist</div>
                    </div>
                  )}
                </div>
              </div>
              <div className="collection-tracklist">
                {activeCollection.isLoading ? (
                  <div style={{ padding: '24px', color: '#888' }}>Loading tracks...</div>
                ) : (
                  activeCollection.tracks && activeCollection.tracks.map((track, i) => (
                    <div key={`col-track-${i}`} className="album-list-item" onClick={() => playCollection(activeCollection.tracks, i)}>
                      <div className="album-list-number">
                        {currentTrack?.id === track.id ? (
                          <div className={`playing-indicator ${!isPlaying ? 'paused' : ''}`}>
                            <div className="waveform-bar"></div>
                            <div className="waveform-bar"></div>
                            <div className="waveform-bar"></div>
                            <div className="waveform-bar"></div>
                          </div>
                        ) : (
                          i + 1
                        )}
                      </div>
                      <img src={getHighResCover(track.cover)} className="album-list-cover" alt="" />
                      <div className="album-list-info">
                        <div className="album-list-title">{track.title}</div>
                        <div className="album-list-artist">{track.artist}</div>
                      </div>
                      <div className="album-list-duration">{track.duration}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'library' && (
            <div className="home-content">
              <div className="home-sections">
                <h2 className="section-title">Liked Albums</h2>
                {likedAlbums.length === 0 ? (
                  <div style={{ color: 'var(--text-secondary)' }}>You haven't liked any albums yet.</div>
                ) : (
                  <div className="home-grid">
                    {likedAlbums.map((album, i) => (
                      <div key={`liked-${i}`} className="card" onClick={() => { setActiveCollection(album); setActiveTab('collection'); }}>
                        <img src={getHighResCover(album.cover)} className="card-cover" alt="" />
                        <div className="card-info">
                          <div className="card-title">{album.title}</div>
                          <div className="card-subtitle">{album.artist}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                <h2 className="section-title" style={{ marginTop: '40px' }}>Your Library</h2>
                {libraryItems.length === 0 ? (
                  <div style={{ color: 'var(--text-secondary)' }}>Your library is empty.</div>
                ) : (
                  <div className="home-grid">
                    {libraryItems.map((item, i) => (
                      <div key={`lib-${i}`} className="card" onClick={() => { setActiveCollection(item); setActiveTab('collection'); }}>
                        <img src={getHighResCover(item.cover)} className="card-cover" alt="" />
                        <div className="card-info">
                          <div className="card-title">{item.title}</div>
                          <div className="card-subtitle">{item.artist}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                <h2 className="section-title" style={{ marginTop: '40px' }}>Local Playlists</h2>
                {localPlaylists.length === 0 ? (
                  <div style={{ color: 'var(--text-secondary)' }}>No local playlists created.</div>
                ) : (
                  <div className="home-grid">
                    {localPlaylists.map((pl, i) => (
                      <div key={`pl-${i}`} className="card" onClick={() => { setActiveCollection({ id: pl.id, title: pl.title, artist: 'Local', cover: pl.tracks[0]?.cover || '', tracks: pl.tracks }); setActiveTab('collection'); }}>
                        <div className="card-cover" style={{ backgroundColor: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {pl.tracks[0] ? <img src={getHighResCover(pl.tracks[0].cover)} style={{width:'100%', height:'100%', objectFit:'cover', borderRadius:'8px'}} alt="" /> : <ListMusic size={48} color="var(--text-secondary)" />}
                        </div>
                        <div className="card-info">
                          <div className="card-title">{pl.title}</div>
                          <div className="card-subtitle">{pl.tracks.length} tracks</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          </div>
        </main>
      </div>

      <footer className="playback-bar no-drag">
        {/* Left Side */}
        <div className="bar-left">
          {currentTrack ? (
            <img src={getHighResCover(currentTrack.cover)} className="bar-cover" alt="" />
          ) : (
            <div className="bar-cover"></div>
          )}
          <div className="bar-song-info">
            <span className="bar-song-title">{currentTrack ? currentTrack.title : 'Song Title'}</span>
            <span className="bar-song-artist">{currentTrack ? currentTrack.artist : 'Artist'}</span>
          </div>
          <button className="bar-icon-btn active" data-tooltip="Save to Liked Songs"><Heart size={16} fill="currentColor" /></button>
        </div>
        
        {/* Center Side */}
        <div className="bar-center">
          <div className="bar-controls">
            <button className="bar-icon-btn" data-tooltip="Enable shuffle"><Shuffle size={16} /></button>
            <button className="bar-icon-btn" onClick={(e) => { e.stopPropagation(); playPrevious(); }} data-tooltip="Previous"><SkipBack size={20} fill="currentColor" /></button>
            <button className="play-circle-btn" onClick={(e) => { e.stopPropagation(); togglePlay(); }} data-tooltip={isPlaying ? "Pause" : "Play"}>
              {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" style={{ marginLeft: '2px' }} />}
            </button>
            <button className="bar-icon-btn" onClick={(e) => { e.stopPropagation(); playNext(); }} data-tooltip="Next"><SkipForward size={20} fill="currentColor" /></button>
            <button className="bar-icon-btn" data-tooltip="Enable repeat"><Repeat size={16} /></button>
          </div>
          <div className="bar-progress-row">
             <span className="bar-time">{formatTime(progress)}</span>
             <div 
               className="progress-bar-bg"
               onClick={(e) => {
                 if (!duration) return;
                 const rect = e.currentTarget.getBoundingClientRect();
                 const pos = (e.clientX - rect.left) / rect.width;
                 seek(pos * duration);
               }}
             >
               <div className="progress-bar-fill" style={{ clipPath: `inset(0 ${100 - (duration ? (progress / duration) * 100 : 0)}% 0 0)` }}></div>
             </div>
             <span className="bar-time">{formatTime(duration)}</span>
          </div>
        </div>
        
        {/* Right Side */}
        <div className="bar-right">
          <button className="bar-icon-btn" data-tooltip="Lyrics"><Mic2 size={16} /></button>
          <button className="bar-icon-btn" data-tooltip="Queue"><ListMusic size={16} /></button>
          <button className="bar-icon-btn" data-tooltip="Connect to a device"><Monitor size={16} /></button>
          <div 
            className="volume-container"
            ref={volumeRef}
          >
            <button className="bar-icon-btn" onClick={() => setShowVolumePopup(!showVolumePopup)}><Volume2 size={16} /></button>
            {showVolumePopup && (
              <div className="volume-popup">
                <div 
                  className="volume-bars-container" 
                  onWheel={(e) => {
                    const delta = e.deltaY > 0 ? -0.05 : 0.05;
                    setVolume(prev => Math.max(0, Math.min(1, prev + delta)));
                  }}
                >
                  {[...Array(27)].map((_, i) => (
                    <div 
                      key={i}
                      className={`volume-bar-vertical ${i === Math.round(volume * 26) ? 'active' : ''}`}
                      onClick={() => setVolume(i / 26)}
                    ></div>
                  ))}
                  <div 
                    className="volume-triangle" 
                    style={{ left: `${Math.round(volume * 26) * 10 - 2}px` }}
                  ></div>
                </div>
              </div>
            )}
          </div>
          <button className="bar-icon-btn" data-tooltip="Picture in picture"><PictureInPicture2 size={16} /></button>
          <button className="bar-icon-btn" data-tooltip="Full screen"><Maximize size={16} /></button>
        </div>
      </footer>

      {showPlaylistModal && (
        <div className="modal-overlay" onClick={() => setShowPlaylistModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">Add to Local Playlist</h2>
            <form onSubmit={handleCreatePlaylist}>
              <input type="text" name="playlistName" placeholder="New Playlist Name" className="modal-input" autoFocus required />
              <button type="submit" className="modal-submit">Create & Add</button>
            </form>
            
            {localPlaylists.length > 0 && (
              <div className="modal-existing">
                <div className="modal-existing-label">Or add to existing:</div>
                <div className="modal-existing-list">
                  {localPlaylists.map(pl => (
                    <div key={pl.id} className="dropdown-item" onClick={() => {
                       setLocalPlaylists(prev => {
                         const next = prev.map(p => p.id === pl.id ? { ...p, tracks: [...p.tracks, ...(activeCollection?.tracks || [])] } : p);
                         localStorage.setItem('moosik_playlists', JSON.stringify(next));
                         return next;
                       });
                       setShowPlaylistModal(false);
                    }}>
                      <ListMusic size={16} color="var(--text-secondary)" />
                      {pl.title} ({pl.tracks.length} tracks)
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default App
