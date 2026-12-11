'use client';

import { useEffect, useState } from 'react';
import AppIcon from '@/lib/AppIcon';

type Award = { category: string; winner_name: string; photo_url?: string | null; winner_stat?: string | null };
type PlayerLeader = { player_name: string; photo_url?: string | null; goals: number; assists: number };
type RecapData = {
  recap: null | { event: { title: string; event_date: string; venue_name: string }; awards: Award[]; standings: { team: string; gf: number; ga: number; gd: number; points: number }[] };
  allTime: { topScorer: PlayerLeader | null; topAssist: PlayerLeader | null; topScorers: PlayerLeader[]; topAssists: PlayerLeader[] };
};
const awardMeta = [
  { category: 'top_scorer', title: 'Top Goal Scorer', unit: 'Goals', icon: 'ball' },
  { category: 'top_assist', title: 'Top Assists', unit: 'Assists', icon: 'boot' },
  { category: 'top_goalkeeper', title: 'Top Goal Keeper', unit: 'Saves', icon: 'goalkeeper' },
];
const teamLabel: Record<string, string> = { 'Tim Merah': 'Red Team', 'Tim Biru': 'Blue Team', 'Tim Hitam': 'Black Team', 'Tim Putih': 'White Team' };
const teamColors: Record<string, string> = { 'Tim Merah': '#dc4545', 'Tim Biru': '#3978d5', 'Tim Hitam': '#252525', 'Tim Putih': '#e4e7e3' };

function formatDate(value: string) {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function HomeRecapSections() {
  const [data, setData] = useState<RecapData | null>(null);
  useEffect(() => {
    let active = true;
    const load = () => fetch('/api/recaps', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => { if (active && result) setData(result); }).catch(() => undefined);
    load();
    const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  if (!data) return null;
  const champion = data.recap?.awards.find((award) => award.category === 'champion');
  const leaders = [
    { category: 'top_scorer', title: 'All-Time Top Scorer', icon: 'ball', stat: data.allTime.topScorer, standings: data.allTime.topScorers || [], count: data.allTime.topScorer?.goals || 0, unit: 'Goals', rankingUnit: 'Goals', field: 'goals' as const },
    { category: 'top_assist', title: 'All-Time Top Assist', icon: 'boot', stat: data.allTime.topAssist, standings: data.allTime.topAssists || [], count: data.allTime.topAssist?.assists || 0, unit: 'Assists', rankingUnit: 'Assists', field: 'assists' as const },
  ];
  const hasAllTime = !!(data.allTime.topScorer || data.allTime.topAssist);

  return <>
    {data.recap && <section className="home-section round-home-awards" data-reveal="section">
      <div className="home-section-card round-home-card">
        <div className="home-section-heading round-home-heading">
          <div className="round-home-title"><span className="round-heading-icon"><AppIcon name="trophy" size={22}/></span><div><h2>Previous Event Awards</h2><p>Winners and full results from the latest event.</p></div></div>
          <span className="round-event-badge"><AppIcon name="calendar" size={14}/>{data.recap.event.title}</span>
        </div>
        {champion && <div className="round-champion-banner">
          {champion.photo_url ? <img src={champion.photo_url} alt={`Winning team ${champion.winner_name}`}/> : <div className="round-champion-placeholder"><AppIcon name="trophy" size={42}/><span>CHAMPION</span></div>}
          <div className="round-champion-fade"/>
          <div className="round-champion-caption"><small><AppIcon name="crown" size={15}/> CHAMPION</small><strong>{champion.winner_name}</strong></div>
        </div>}
        <div className="round-award-public-grid">
          {awardMeta.map((meta) => {
            const award = data.recap?.awards.find((item) => item.category === meta.category);
            return <article className="round-award-public" key={meta.category}>
              <div className="round-award-public-label"><AppIcon name={meta.icon} size={17}/><b>{meta.title}</b></div>
              {award?.photo_url ? <div className="round-award-public-photo"><img src={award.photo_url} alt={award.winner_name}/><span aria-hidden="true"/></div> : <div className="round-award-public-placeholder"><AppIcon name="user-round" size={28}/></div>}
              <strong>{award?.winner_name || 'To be announced'}</strong>
              {award?.winner_stat && <span>{/^\d+$/.test(award.winner_stat.trim()) ? `${award.winner_stat} ${meta.unit}` : award.winner_stat}</span>}
            </article>;
          })}
        </div>
        <div className="round-public-standings">
          <h3><AppIcon name="chart-no-axes-column-increasing" size={19}/> Standings</h3>
          <div className="round-public-table">
            <div className="round-public-table-head"><span>#</span><span>Team</span><span>GF</span><span>GA</span><span>GD</span><span>Points</span></div>
            {data.recap.standings.map((team, index) => <div className={`round-public-table-row ${index === 0 ? 'is-champion' : ''}`} key={team.team}>
              <b>{index + 1}</b><strong><i style={{ background: teamColors[team.team] }}/>{teamLabel[team.team] || team.team}</strong><span>{team.gf}</span><span>{team.ga}</span><span>{team.gd > 0 ? '+' : ''}{team.gd}</span><b>{team.points}</b>
            </div>)}
          </div>
        </div>
      </div>
    </section>}
    {hasAllTime && <section className="home-section round-home-alltime" data-reveal="section">
      <div className="home-section-card round-home-card">
        <div className="home-section-heading round-home-heading">
          <div className="round-home-title"><span className="round-heading-icon"><AppIcon name="chart-no-axes-column-increasing" size={22}/></span><div><h2>All-Time Statistics</h2><p>Player performance across all ROUND events.</p></div></div>
        </div>
        <div className="round-alltime-list">
          {leaders.map((leader) => leader.stat && <article className="round-alltime-row" key={leader.category}>
            <div className="round-alltime-card-head"><span className="round-alltime-icon"><AppIcon name={leader.icon} size={21}/></span><b>{leader.category === 'top_scorer' ? 'TOP SCORER' : 'TOP ASSIST'}</b></div>
            {leader.stat.photo_url ? <img className="round-alltime-photo" src={leader.stat.photo_url} alt={leader.stat.player_name}/> : <span className="round-alltime-avatar"><AppIcon name="user-round" size={34}/></span>}
            <strong className="round-alltime-count">{leader.count}<small>{leader.unit}</small></strong>
            <b className="round-alltime-name">{leader.stat.player_name}</b>
            <div className="round-home-alltime-standings">
              <h3>{leader.category === 'top_scorer' ? 'ALL-TIME TOP SCORER' : 'ALL-TIME TOP ASSIST'}</h3>
              {leader.standings.slice(0, 5).map((player, index) => <div className={`round-home-alltime-standing ${index === 0 ? 'is-leader' : ''}`} key={`${leader.category}-${player.player_name}`}>
                <b className="round-home-alltime-rank">{index + 1}</b>
                <span>{player.player_name}</span>
                <strong>{player[leader.field]} <small>{leader.rankingUnit}</small></strong>
              </div>)}
            </div>
          </article>)}
        </div>
      </div>
    </section>}
  </>;
}
