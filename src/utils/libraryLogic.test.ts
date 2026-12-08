import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_TRACKS } from '../data/tracks.ts';
import {
  addTrackToPlaylist,
  createPlaylist,
  deletePlaylist,
  formatTotalDuration,
  getTrackFormatBadge,
  groupTracksByAlbum,
  groupTracksByArtist,
  mergeUniqueTracks,
  recordRecentlyPlayed,
  removeTrackFromPlaylist,
  renamePlaylist,
  resolveRecentlyPlayedTracks,
  searchCatalog,
  toggleTrackInPlaylist,
} from './libraryLogic.ts';

describe('library grouping, playlists, recently played, and search', () => {
  it('derives clean uppercase format badges for local and sample tracks', () => {
    assert.equal(getTrackFormatBadge(SAMPLE_TRACKS[0]), 'WAV');
    assert.equal(
      getTrackFormatBadge({
        ...SAMPLE_TRACKS[0],
        isSynthesizedSample: false,
        audioFormat: 'flac',
      }),
      'FLAC'
    );
    assert.equal(
      getTrackFormatBadge({
        ...SAMPLE_TRACKS[0],
        isSynthesizedSample: false,
        audioFormat: undefined,
        fileName: '03 - Track.mp3',
      }),
      'MP3'
    );
  });

  it('groups tracks cleanly by album and by artist', () => {
    const extraTrack = {
      ...SAMPLE_TRACKS[0],
      id: 'extra-midnight',
      title: 'Midnight Echoes (Reprise)',
    };
    const combined = [...SAMPLE_TRACKS, extraTrack];

    const albums = groupTracksByAlbum(combined);
    const nocturnal = albums.find((a) => a.album === SAMPLE_TRACKS[0].album);
    assert.ok(nocturnal);
    assert.equal(nocturnal.tracks.length, 2);

    const artists = groupTracksByArtist(combined);
    const luna = artists.find((a) => a.artist === SAMPLE_TRACKS[0].artist);
    assert.ok(luna);
    assert.equal(luna.tracks.length, 2);
    assert.equal(luna.albumCount, 1);
  });

  it('maintains deduplicated chronological recently played history with cap', () => {
    let history: string[] = [];
    history = recordRecentlyPlayed(history, 'a', 3);
    history = recordRecentlyPlayed(history, 'b', 3);
    history = recordRecentlyPlayed(history, 'c', 3);
    history = recordRecentlyPlayed(history, 'a', 3);
    assert.deepEqual(history, ['a', 'c', 'b']);

    history = recordRecentlyPlayed(history, 'd', 3);
    assert.deepEqual(history, ['d', 'a', 'c']);

    const resolved = resolveRecentlyPlayedTracks(
      [SAMPLE_TRACKS[2].id, 'missing-id', SAMPLE_TRACKS[0].id],
      SAMPLE_TRACKS
    );
    assert.deepEqual(
      resolved.map((t) => t.id),
      [SAMPLE_TRACKS[2].id, SAMPLE_TRACKS[0].id]
    );
  });

  it('supports full playlist CRUD and track toggling without duplicates', () => {
    assert.equal(createPlaylist([], '   '), null);

    const createdRes = createPlaylist([], '  Late Night Focus  ', 1000);
    assert.ok(createdRes);
    assert.equal(createdRes.created.name, 'Late Night Focus');
    let lists = createdRes.playlists;
    const pid = createdRes.created.id;

    lists = renamePlaylist(lists, pid, 'Midnight Coding', 2000);
    assert.equal(lists[0].name, 'Midnight Coding');

    lists = addTrackToPlaylist(lists, pid, SAMPLE_TRACKS[0].id, 3000);
    lists = addTrackToPlaylist(lists, pid, SAMPLE_TRACKS[0].id, 3100);
    assert.deepEqual(lists[0].trackIds, [SAMPLE_TRACKS[0].id]);

    lists = toggleTrackInPlaylist(lists, pid, SAMPLE_TRACKS[1].id, 3200);
    assert.deepEqual(lists[0].trackIds, [
      SAMPLE_TRACKS[0].id,
      SAMPLE_TRACKS[1].id,
    ]);

    lists = removeTrackFromPlaylist(lists, pid, SAMPLE_TRACKS[0].id, 3300);
    assert.deepEqual(lists[0].trackIds, [SAMPLE_TRACKS[1].id]);

    lists = deletePlaylist(lists, pid);
    assert.equal(lists.length, 0);
  });

  it('categorizes search results with Top Result and matching tracks/albums/artists', () => {
    const res = searchCatalog(SAMPLE_TRACKS, 'Solaris');
    assert.ok(res.topResult);
    assert.equal(res.topResult.title, 'Solaris Drift');
    assert.equal(res.tracks.length, 1);
    assert.equal(res.tracks[0].title, 'Solaris Drift');

    const artistSearch = searchCatalog(SAMPLE_TRACKS, 'Luna Ray');
    assert.ok(artistSearch.topResult);
    assert.equal(artistSearch.topResult.type, 'artist');
    assert.equal(artistSearch.topResult.title, 'Luna Ray');
    assert.equal(artistSearch.artists.length, 1);

    const empty = searchCatalog(SAMPLE_TRACKS, 'nonexistent-xyz');
    assert.equal(empty.topResult, null);
    assert.equal(empty.tracks.length, 0);
  });

  it('merges unique tracks cleanly and formats total duration', () => {
    const merged = mergeUniqueTracks(SAMPLE_TRACKS, [
      SAMPLE_TRACKS[0],
      { ...SAMPLE_TRACKS[0], id: 'local-new-1' },
    ]);
    assert.equal(merged.length, SAMPLE_TRACKS.length + 1);
    assert.equal(formatTotalDuration([SAMPLE_TRACKS[0]]), '3 min 47 sec');
  });
});
