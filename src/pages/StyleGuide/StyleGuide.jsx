import { useState } from 'react';
import { Link } from 'react-router';
import {
  Accordion, Avatar, Badge, Button, Card, Checkbox, EmptyState, Field, FieldGroup,
  Input, Modal, ModalClose, Radio, Select, Skeleton, Tabs, Tag, Textarea, useToast,
} from '../../ui';
import styles from './StyleGuide.module.css';

// Development-only reference for tokens and UI components (route: /styleguide).

const PALETTES = [
  { name: 'Ink (navbar, overlays)', prefix: 'ink', steps: [700, 800, 900] },
  { name: 'Orange (accent, "Find Au Pair")', prefix: 'orange', steps: [50, 100, 300, 400, 500, 600, 700] },
  { name: 'Cyan (primary, "Find Host")', prefix: 'cyan', steps: [50, 100, 400, 500, 600, 700, 800] },
  { name: 'Gray', prefix: 'gray', steps: [0, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900] },
];
const TYPE_SCALE = ['5xl', '4xl', '3xl', '2xl', 'xl', 'lg', 'base', 'sm', 'xs'];
const SPACING = [1, 2, 3, 4, 6, 8, 12, 16, 24];
const RADII = ['sm', 'md', 'lg', 'xl', 'full'];
const SHADOWS = ['sm', 'md', 'lg'];

const Section = ({ title, children }) => (
  <section className={styles.section}>
    <h2 className={styles.sectionTitle}>{title}</h2>
    {children}
  </section>
);

const StyleGuide = () => {
  const toast = useToast();
  const [tags, setTags] = useState(['Tagalog', 'Cebuano', 'English']);
  const [email, setEmail] = useState('');
  const emailError = email && !email.includes('@') ? 'Enter a valid email address.' : undefined;

  return (
    <div className={`page container ${styles.guide}`}>
      <header>
        <h1>Style guide</h1>
        <p className={styles.lead}>
          Design tokens from <code>src/styles/tokens.css</code> and components from <code>src/ui/</code>.
          This page only exists in development builds.
        </p>
      </header>

      <Section title="Colors">
        {PALETTES.map(({ name, prefix, steps }) => (
          <div key={prefix} className={styles.palette}>
            <h3 className={styles.paletteName}>{name}</h3>
            <div className={styles.swatches}>
              {steps.map((step) => (
                <div key={step} className={styles.swatch}>
                  <span className={styles.chip} style={{ background: `var(--${prefix}-${step})` }} />
                  <code>--{prefix}-{step}</code>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Typography">
        <p className={styles.note}>Body: <code>--font-body</code> · Display: <code>--font-display</code> · Sizes are fluid between phone and desktop.</p>
        <p className={styles.display}>Au Pair Central</p>
        <p className={styles.typeRow} style={{ fontSize: 'var(--text-5xl)', fontWeight: 700 }}>A Home Away from Home:</p>
        {TYPE_SCALE.map((size) => (
          <p key={size} className={styles.typeRow} style={{ fontSize: `var(--text-${size})` }}>
            <code>--text-{size}</code> Isang tahanan, malayo sa tahanan
          </p>
        ))}
      </Section>

      <Section title="Spacing, radius & shadow">
        <div className={styles.spacing}>
          {SPACING.map((n) => (
            <div key={n} className={styles.spaceRow}>
              <code>--space-{n}</code>
              <span className={styles.spaceBar} style={{ width: `var(--space-${n})` }} />
            </div>
          ))}
        </div>
        <div className={styles.boxes}>
          {RADII.map((r) => (
            <div key={r} className={styles.box} style={{ borderRadius: `var(--radius-${r})` }}><code>--radius-{r}</code></div>
          ))}
        </div>
        <div className={styles.boxes}>
          {SHADOWS.map((s) => (
            <div key={s} className={styles.box} style={{ boxShadow: `var(--shadow-${s})` }}><code>--shadow-{s}</code></div>
          ))}
        </div>
      </Section>

      <Section title="Button">
        <div className="cluster">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
        </div>
        <div className="cluster">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button as={Link} to="/" variant="secondary">Link as button</Button>
        </div>
      </Section>

      <Section title="Badge, Tag & Avatar">
        <div className="cluster">
          <Badge>Neutral</Badge>
          <Badge tone="primary">Primary</Badge>
          <Badge tone="accent">Accent</Badge>
          <Badge tone="success" dot>Open</Badge>
          <Badge tone="warning" dot>Restricted</Badge>
          <Badge tone="danger" dot>Suspended</Badge>
        </div>
        <div className="cluster">
          {tags.map((t) => (
            <Tag key={t} onRemove={() => setTags((list) => list.filter((x) => x !== t))}>{t}</Tag>
          ))}
          {tags.length === 0 && <Button size="sm" variant="ghost" onClick={() => setTags(['Tagalog', 'Cebuano', 'English'])}>Reset tags</Button>}
        </div>
        <div className="cluster">
          <Avatar name="Maria Santos" size="sm" />
          <Avatar name="Jose Reyes" size="md" />
          <Avatar name="Ana Cruz" size="lg" />
          <Avatar name="Liza Mendoza" size="xl" src="broken-image.jpg" />
        </div>
      </Section>

      <Section title="Card">
        <div className={styles.cards}>
          <Card>
            <h3 className={styles.cardTitle}>Static card</h3>
            <p className={styles.cardText}>Grouped content on a surface.</p>
          </Card>
          <Card as={Link} to="/" interactive className={styles.cardLink}>
            <h3 className={styles.cardTitle}>Interactive card</h3>
            <p className={styles.cardText}>Lifts on hover. Rendered as a link.</p>
          </Card>
          <Card padding="sm">
            <div className="cluster">
              <Avatar name="Maria Santos" />
              <div>
                <strong>Maria Santos</strong>
                <div className={styles.cardText}>Cebu · Tagalog, Cebuano, English</div>
              </div>
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Form controls">
        <form className={styles.form} onSubmit={(e) => e.preventDefault()} noValidate>
          <Field label="Full name" hint="As it appears on your passport." required>
            <Input placeholder="Juan dela Cruz" />
          </Field>
          <Field label="Email" error={emailError}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Type without @ to see the error" />
          </Field>
          <Field label="Destination country">
            <Select defaultValue="">
              <option value="" disabled>Choose a country</option>
              <option>Belgium</option>
              <option>Denmark</option>
              <option>Norway</option>
            </Select>
          </Field>
          <Field label="About you">
            <Textarea placeholder="Tell families about yourself" />
          </Field>
          <FieldGroup legend="I am a…" inline>
            <Radio name="sg-role" value="aupair" label="Au pair" defaultChecked />
            <Radio name="sg-role" value="family" label="Host family" />
          </FieldGroup>
          <FieldGroup legend="Languages" hint="Choose all that apply.">
            <Checkbox label="English" defaultChecked />
            <Checkbox label="Tagalog" defaultChecked />
            <Checkbox label="Cebuano" />
          </FieldGroup>
          <Field label="Disabled">
            <Input disabled value="Can't edit this" />
          </Field>
        </form>
      </Section>

      <Section title="Tabs">
        <Tabs
          label="Example tabs"
          items={[
            { value: 'aupair', label: 'For au pairs', content: <p>Steps for au pairs go here.</p> },
            { value: 'family', label: 'For families', content: <p>Steps for host families go here.</p> },
          ]}
        />
      </Section>

      <Section title="Accordion">
        <Accordion
          items={[
            { value: 'q1', title: 'Is it free for au pairs?', content: <p>Example answer text.</p> },
            { value: 'q2', title: 'What is the CFO seminar?', content: <p>Example answer text.</p> },
            { value: 'q3', title: 'Which countries can I go to?', content: <p>Example answer text.</p> },
          ]}
        />
      </Section>

      <Section title="Modal & Toast">
        <div className="cluster">
          <Modal
            trigger={<Button variant="secondary">Open modal</Button>}
            title="Save this family?"
            description="They will appear in your shortlist."
            footer={(
              <>
                <ModalClose asChild><Button variant="ghost">Cancel</Button></ModalClose>
                <ModalClose asChild><Button onClick={() => toast({ title: 'Saved to shortlist', tone: 'success' })}>Save</Button></ModalClose>
              </>
            )}
          >
            <p>Modal body content.</p>
          </Modal>
          <Button variant="ghost" onClick={() => toast({ title: 'Profile updated', description: 'Families can now see your changes.' })}>Info toast</Button>
          <Button variant="ghost" onClick={() => toast({ title: 'Check this offer', description: 'Pocket money is below the legal minimum.', tone: 'warning' })}>Warning toast</Button>
          <Button variant="ghost" onClick={() => toast({ title: 'Never pay a host family', description: 'Requests for fees are a scam sign.', tone: 'danger' })}>Danger toast</Button>
        </div>
      </Section>

      <Section title="Skeleton & EmptyState">
        <Card padding="sm" className={styles.skeletonCard}>
          <Skeleton shape="circle" />
          <div className="stack" style={{ '--stack-gap': 'var(--space-2)', flex: 1 }}>
            <Skeleton width="60%" />
            <Skeleton width="90%" />
            <Skeleton width="40%" />
          </div>
        </Card>
        <EmptyState
          icon={(
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
          title="No au pairs match these filters"
          description="Try removing a filter or choosing more countries."
          action={<Button variant="secondary" size="sm">Clear filters</Button>}
        />
      </Section>
    </div>
  );
};

export default StyleGuide;
