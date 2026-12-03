'use client';
import dynamic from 'next/dynamic';

// Toute l'application (et Phaser) ne s'exécute que côté navigateur.
const App = dynamic(() => import('@/components/App'), { ssr: false });

export default function Page() { return <App />; }
