import { useState, useEffect, useRef, useCallback } from 'react';

export function useAudioPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [currentTrack, setCurrentTrack] = useState(null);
  
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);

  const audioRef = useRef(new Audio());
  
  // Use refs for the event listener to access latest state without re-binding
  const queueRef = useRef([]);
  const queueIndexRef = useRef(0);

  useEffect(() => {
    queueRef.current = queue;
    queueIndexRef.current = queueIndex;
  }, [queue, queueIndex]);

  const playNext = useCallback(async () => {
    const nextIndex = queueIndexRef.current + 1;
    if (nextIndex < queueRef.current.length) {
      setQueueIndex(nextIndex);
      await playTrackInternal(queueRef.current[nextIndex]);
    } else {
      setIsPlaying(false);
    }
  }, []);

  const playPrevious = useCallback(async () => {
    // If progress > 3s, restart song, else go to previous
    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
    } else {
      const prevIndex = queueIndexRef.current - 1;
      if (prevIndex >= 0) {
        setQueueIndex(prevIndex);
        await playTrackInternal(queueRef.current[prevIndex]);
      }
    }
  }, []);

  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => setProgress(audio.currentTime);
    const handleDurationChange = () => setDuration(audio.duration);
    const handleEnded = () => {
      setIsPlaying(false);
      playNext();
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    
    audio.volume = volume;

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
    };
  }, [playNext, volume]);

  useEffect(() => {
    audioRef.current.volume = volume;
  }, [volume]);

  const playTrackInternal = async (trackMetadata) => {
    setCurrentTrack(trackMetadata);
    audioRef.current.pause();
    
    if (trackMetadata.id && window.electronAPI) {
      try {
        const url = `https://www.youtube.com/watch?v=${trackMetadata.id}`;
        const res = await window.electronAPI.getYtStream(url);
        
        if (res.success && res.url) {
          audioRef.current.src = res.url;
          audioRef.current.play().catch(e => console.error("Playback failed:", e));
          setIsPlaying(true);
          
          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: trackMetadata.title,
              artist: trackMetadata.artist,
              artwork: [
                { src: trackMetadata.cover, sizes: '512x512', type: 'image/jpeg' }
              ]
            });
            navigator.mediaSession.setActionHandler('play', () => audioRef.current.play());
            navigator.mediaSession.setActionHandler('pause', () => audioRef.current.pause());
            navigator.mediaSession.setActionHandler('previoustrack', () => playPrevious());
            navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
          }
        }
      } catch (err) {
        console.error("Failed to fetch stream:", err);
      }
    }
  };

  const playTrack = useCallback((track) => {
    setQueue([track]);
    setQueueIndex(0);
    playTrackInternal(track);
  }, []);

  const playCollection = useCallback((tracks, startIndex = 0, shuffle = false) => {
    let newQueue = [...tracks];
    let startTrack = newQueue[startIndex];
    
    if (shuffle) {
      // Shuffle the queue but keep the starting track at index 0 (if a track was clicked)
      // If we just clicked "Shuffle", we shuffle everything and play index 0.
      const shuffled = [...tracks].sort(() => Math.random() - 0.5);
      // If a specific start index was requested with shuffle, we put it at the front
      if (startIndex !== 0 || (startIndex === 0 && startTrack)) {
         const filtered = shuffled.filter(t => t.id !== startTrack.id);
         newQueue = [startTrack, ...filtered];
      } else {
         newQueue = shuffled;
      }
      startIndex = 0;
    }

    setQueue(newQueue);
    setQueueIndex(startIndex);
    playTrackInternal(newQueue[startIndex]);
  }, []);

  const addToQueue = useCallback((tracks) => {
    const toAdd = Array.isArray(tracks) ? tracks : [tracks];
    setQueue(prev => {
      const newQ = [...prev, ...toAdd];
      if (prev.length === 0) {
        setQueueIndex(0);
        playTrackInternal(toAdd[0]);
      }
      return newQ;
    });
  }, []);

  const insertNext = useCallback((track) => {
    setQueue(prev => {
      if (prev.length === 0) {
        setQueueIndex(0);
        playTrackInternal(track);
        return [track];
      }
      const newQ = [...prev];
      newQ.splice(queueIndex + 1, 0, track);
      return newQ;
    });
  }, [queueIndex]);

  const togglePlay = useCallback(() => {
    if (audioRef.current.paused) {
      audioRef.current.play().catch(e => console.error(e));
    } else {
      audioRef.current.pause();
    }
  }, []);

  const seek = useCallback((timeInSeconds) => {
    audioRef.current.currentTime = timeInSeconds;
    setProgress(timeInSeconds);
  }, []);

  return {
    isPlaying,
    progress,
    duration,
    volume,
    currentTrack,
    queue,
    queueIndex,
    playTrack,
    playCollection,
    addToQueue,
    insertNext,
    playNext,
    playPrevious,
    togglePlay,
    seek,
    setVolume
  };
}
