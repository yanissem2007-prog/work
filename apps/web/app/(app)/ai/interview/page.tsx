'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ScoreBar, StudioPage } from '@/components/ai/StudioPage';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useStudio } from '@/hooks/useStudio';

const KINDS = ['mixed', 'behavioral', 'technical'] as const;
const LEVELS = ['intern', 'entry', 'mid', 'senior'] as const;
const QUESTION_COUNT = 5;
const MIN_ANSWER = 20;

interface Setup {
  role: string;
  kind: (typeof KINDS)[number];
  level: (typeof LEVELS)[number];
}

interface Question {
  kind: string;
  question: string;
}

interface Feedback {
  score: number;
  content: string;
  communication: string;
  improvements: string[];
  example: string;
}

export default function InterviewPage() {
  const t = useTranslations('studio.interview');
  const [setup, setSetup] = useState<Setup>({ role: '', kind: 'mixed', level: 'entry' });
  const prepare = useStudio<Setup & { count: number }, { questions: Question[] }>('interview/questions');
  const questions = prepare.data?.questions;

  return (
    <StudioPage title={t('title')} intro={t('intro')}>
      {questions ? (
        <Session role={setup.role} questions={questions} onRestart={prepare.reset} />
      ) : (
        <form
          className="panel grid gap-4 rounded-2xl p-5 sm:grid-cols-2 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            prepare.mutate({ ...setup, role: setup.role.trim(), count: QUESTION_COUNT });
          }}
        >
          <div className="sm:col-span-2">
            <Input
              label={t('role')}
              placeholder={t('rolePlaceholder')}
              value={setup.role}
              maxLength={120}
              onChange={(e) => setSetup({ ...setup, role: e.target.value })}
            />
          </div>
          <Select
            label={t('kind')}
            value={setup.kind}
            onChange={(e) => setSetup({ ...setup, kind: e.target.value as Setup['kind'] })}
          >
            {KINDS.map((v) => (
              <option key={v} value={v}>
                {t(`kinds.${v}`)}
              </option>
            ))}
          </Select>
          <Select
            label={t('level')}
            value={setup.level}
            onChange={(e) => setSetup({ ...setup, level: e.target.value as Setup['level'] })}
          >
            {LEVELS.map((v) => (
              <option key={v} value={v}>
                {t(`levels.${v}`)}
              </option>
            ))}
          </Select>
          <Button
            type="submit"
            variant="accent"
            loading={prepare.isPending}
            disabled={setup.role.trim().length < 2}
            className="sm:col-span-2 sm:justify-self-start"
          >
            {t('start')}
          </Button>
        </form>
      )}
    </StudioPage>
  );
}

function Session(props: { role: string; questions: Question[]; onRestart: () => void }) {
  const { role, questions, onRestart } = props;
  const t = useTranslations('studio.interview');
  const [current, setCurrent] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [answer, setAnswer] = useState('');
  const review = useStudio<{ role: string; question: string; answer: string }, Feedback>('interview/feedback');

  if (current >= questions.length) {
    const average = Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
    return (
      <section className="panel space-y-6 rounded-2xl p-5 sm:p-8">
        <h2 className="text-2xl font-semibold tracking-tighter">{t('done', { score: average })}</h2>
        {questions.map((q, i) => (
          <ScoreBar key={q.question} label={q.question} score={scores[i]} />
        ))}
        <Button variant="accent" onClick={onRestart}>
          {t('restart')}
        </Button>
      </section>
    );
  }

  const { question } = questions[current];
  const feedback = review.data;

  return (
    <section className="panel space-y-5 rounded-2xl p-5 sm:p-8">
      <p className="text-sm text-muted">{t('progress', { n: current + 1, total: questions.length })}</p>
      <h2 className="max-w-2xl text-2xl font-semibold leading-snug tracking-tighter">{question}</h2>
      <Textarea
        label={t('answer')}
        value={answer}
        maxLength={6000}
        readOnly={!!feedback}
        onChange={(e) => setAnswer(e.target.value)}
        className="min-h-40"
      />
      {feedback ? (
        <div aria-live="polite" className="space-y-5">
          <ScoreBar label={t('score')} score={feedback.score} />
          <p className="leading-relaxed">{feedback.content}</p>
          <p className="leading-relaxed">{feedback.communication}</p>
          <ul className="list-disc space-y-1.5 ps-5 marker:text-accent">
            {feedback.improvements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <details>
            <summary className="cursor-pointer text-accent">{t('example')}</summary>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed">{feedback.example}</p>
          </details>
          <Button
            variant="accent"
            onClick={() => {
              review.reset();
              setAnswer('');
              setCurrent(current + 1);
            }}
          >
            {t(current + 1 === questions.length ? 'finish' : 'next')}
          </Button>
        </div>
      ) : (
        <Button
          variant="accent"
          loading={review.isPending}
          disabled={answer.trim().length < MIN_ANSWER}
          onClick={() =>
            review.mutate(
              { role, question, answer: answer.trim() },
              { onSuccess: (data) => setScores((all) => [...all, data.score]) }
            )
          }
        >
          {t('submit')}
        </Button>
      )}
    </section>
  );
}
