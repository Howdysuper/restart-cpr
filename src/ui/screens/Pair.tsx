/**
 * Pair.tsx — F5 offline pairing with QR codes (playbook §19).
 * Laptop: show offer QR → scan the phone's answer QR → connected → Laptop Coach.
 * Phone: scan the laptop's offer QR → show answer QR → connected → practice.
 * Fallback: if the channel has not opened 10 s after the answer, offer phone-only mode.
 */
import { useCallback, useEffect, useState, type JSX } from 'react';
import { usePeer } from '../../pairing/peerStore';
import { packQr, unpackQr } from '../../pairing/qrSignal';
import { Button, Note } from '../components/Controls';
import { QrCode, QrScanner } from '../components/Qr';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useT } from '../store';
import s from './screens.module.css';

/** Channel must open within this long after the answer is exchanged (playbook §19). */
const OPEN_TIMEOUT_MS = 10000;
/** How long the phone shows its answer before suggesting phone-only mode. */
const GUEST_WAIT_MS = 30000;

type Step =
  'choose' | 'host-offer' | 'host-scan' | 'guest-scan' | 'guest-answer' | 'connected' | 'failed';

/** F5. */
export function Pair(): JSX.Element {
  const t = useT();
  const { create, status, role, close, rttMs } = usePeer();
  const [step, setStep] = useState<Step>(status === 'open' ? 'connected' : 'choose');
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'open') setStep('connected');
    if (status === 'failed') setStep('failed');
  }, [status]);

  // Phone side: the laptop needs time to scan our answer, so allow 30 s before falling back.
  useEffect(() => {
    if (step !== 'guest-answer') return;
    const id = window.setTimeout(() => {
      if (usePeer.getState().status !== 'open') setStep('failed');
    }, GUEST_WAIT_MS);
    return () => window.clearTimeout(id);
  }, [step]);

  const asHost = async (): Promise<void> => {
    setError(null);
    const peer = create('host');
    const offer = await peer.createOffer();
    setQr(packQr('offer', offer));
    setStep('host-offer');
  };

  const onGuestScan = useCallback(
    async (text: string) => {
      const packed = unpackQr(text);
      if (packed?.kind !== 'offer') {
        setError('That is not a ReStart pairing code. Scan the code on the laptop.');
        return;
      }
      const peer = create('guest');
      const answer = await peer.acceptOffer(packed.payload);
      setQr(packQr('answer', answer));
      setStep('guest-answer');
    },
    [create],
  );

  const onHostScan = useCallback(async (text: string) => {
    const packed = unpackQr(text);
    const peer = usePeer.getState().peer;
    if (packed?.kind !== 'answer' || !peer) {
      setError('That is not the phone’s answer code.');
      return;
    }
    await peer.acceptAnswer(packed.payload);
    window.setTimeout(() => {
      if (usePeer.getState().status !== 'open') setStep('failed');
    }, OPEN_TIMEOUT_MS);
  }, []);

  return (
    <Shell title={t('pairTitle')} back="home">
      {step === 'choose' && (
        <>
          <p className={s.lead}>{t('pairIntro')}</p>
          <div className={s.stack}>
            <Button variant="primary" big block icon="laptop" onClick={() => void asHost()}>
              {t('thisIsLaptop')}
            </Button>
            <Button
              variant="secondary"
              big
              block
              icon="phone"
              onClick={() => setStep('guest-scan')}
            >
              {t('thisIsPhone')}
            </Button>
          </div>
          <Note>
            No internet is used: the two devices talk directly over your Wi-Fi or phone hotspot. If
            pairing is not possible, phone-only mode does everything except arm form.
          </Note>
          <Button variant="quiet" onClick={() => navigate('coach')}>
            Open Laptop Coach with a simulated phone
          </Button>
        </>
      )}

      {step === 'host-offer' && qr && (
        <section className={s.stack}>
          <ol className={s.ol}>
            <li>{t('showOffer')}.</li>
            <li>{t('scanAnswer')}.</li>
          </ol>
          <QrCode text={qr} label="Pairing code for the phone to scan" />
          <Button variant="primary" big block icon="camera" onClick={() => setStep('host-scan')}>
            {t('scanAnswer')}
          </Button>
        </section>
      )}
      {step === 'host-scan' && (
        <QrScanner onResult={(x) => void onHostScan(x)} facing="user" hint={t('scanAnswer')} />
      )}

      {step === 'guest-scan' && (
        <QrScanner
          onResult={(x) => void onGuestScan(x)}
          facing="environment"
          hint={t('scanOffer')}
        />
      )}
      {step === 'guest-answer' && qr && (
        <section className={s.stack}>
          <p className={s.lead}>{t('showAnswer')}.</p>
          <QrCode text={qr} label="Answer code for the laptop camera" />
        </section>
      )}

      {step === 'connected' && (
        <section className={s.stack}>
          <Note icon="check">
            {t('connected')}
            {rttMs !== null && <span className="num"> · {Math.round(rttMs)} ms round trip</span>}
          </Note>
          {role === 'host' ? (
            <Button variant="primary" big block icon="camera" onClick={() => navigate('coach')}>
              {t('coachTitle')}
            </Button>
          ) : (
            <Button
              variant="primary"
              big
              block
              icon="play"
              onClick={() => navigate('session', { d: '60', mode: 'phone' })}
            >
              {t('practiceNow')}
            </Button>
          )}
          <Button
            variant="quiet"
            onClick={() => {
              close();
              setStep('choose');
            }}
          >
            Disconnect
          </Button>
        </section>
      )}

      {step === 'failed' && (
        <section className={s.stack}>
          <Note warn>{t('pairFailed')}</Note>
          <Button
            variant="primary"
            big
            block
            icon="phone"
            onClick={() => {
              close();
              navigate('home');
            }}
          >
            {t('phoneOnly')}
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              close();
              setStep('choose');
            }}
          >
            Try again
          </Button>
        </section>
      )}

      {error && <Note warn>{error}</Note>}
    </Shell>
  );
}
