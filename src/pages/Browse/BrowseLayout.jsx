import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFilter, faTableCellsLarge, faList, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, EmptyState, Field, Select, Skeleton } from '../../ui';
import PageHeader from '../../components/PageHeader';
import styles from './Browse.module.css';

/**
 * Shared layout for the au pair and family lists.
 * fields: [{ key, label, options: [{ value, label }], anyLabel, disabledHint? }] (a hint disables it)
 * sorts: [{ value, label }]; results: { items, total, page, pageSize }, or undefined while loading.
 */
const BrowseLayout = ({
  header, fields, filters, onFilter, onClear, sorts, results, loading, error, onRetry, renderItem,
}) => {
  const { t } = useTranslation('browse');
  const [showFilters, setShowFilters] = useState(false);
  const panelId = useId();
  const layout = filters.view === 'list' ? 'list' : 'grid';
  const activeCount = fields.filter(({ key }) => filters[key]).length;
  const pages = results ? Math.max(1, Math.ceil(results.total / results.pageSize)) : 1;
  const resultsRef = useRef(null);
  const goToPage = (page) => {
    onFilter('page', page > 1 ? String(page) : '');
    resultsRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <PageHeader eyebrow={header.eyebrow} title={header.title} intro={header.intro} />
      <div className={`container ${styles.page}`}>
        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            <Button
              variant="secondary" fullWidth className={styles.filterToggle}
              aria-expanded={showFilters} aria-controls={panelId}
              onClick={() => setShowFilters((s) => !s)}
            >
              <FontAwesomeIcon icon={faFilter} aria-hidden="true" />
              {t(showFilters ? 'filters.hide' : 'filters.show')}
              {activeCount > 0 && <span className={styles.activeCount}>{activeCount}</span>}
            </Button>

            <section id={panelId} className={`${styles.panel} ${showFilters ? styles.panelOpen : ''}`} aria-labelledby={`${panelId}-title`}>
              <h2 id={`${panelId}-title`} className={styles.panelTitle}>{t('filters.title')}</h2>
              {fields.map(({ key, label, options, anyLabel, disabledHint }) => (
                <Field key={key} label={label} hint={disabledHint}>
                  <Select value={disabledHint ? '' : filters[key]} disabled={Boolean(disabledHint)} onChange={(e) => onFilter(key, e.target.value)}>
                    <option value="">{anyLabel}</option>
                    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </Field>
              ))}
              {activeCount > 0 && (
                <Button variant="ghost" size="sm" onClick={onClear}>{t('filters.clear')}</Button>
              )}
            </section>
          </aside>

          <section ref={resultsRef} className={styles.results} aria-label={header.title} aria-busy={loading}>
            <div className={styles.toolbar}>
              <p className={styles.count} aria-live="polite">
                {results ? t('count', { count: results.total }) : '\u00A0'}
              </p>
              <div className={styles.toolbarControls}>
                <label className={styles.sortLabel}>
                  {t('sort.label')}
                  <Select value={filters.sort || sorts[0].value} onChange={(e) => onFilter('sort', e.target.value === sorts[0].value ? '' : e.target.value)}>
                    {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </Select>
                </label>
                <div role="group" aria-label={t('view.label')} className={styles.viewToggle}>
                  {[['grid', faTableCellsLarge], ['list', faList]].map(([value, icon]) => (
                    <button
                      key={value} type="button" aria-pressed={layout === value}
                      onClick={() => onFilter('view', value === 'grid' ? '' : value)}
                    >
                      <FontAwesomeIcon icon={icon} aria-hidden="true" />
                      <span className="visually-hidden">{t(`view.${value}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error ? (
              <div className={styles.error} role="alert">
                <p>{t('error')}</p>
                <Button variant="secondary" size="sm" onClick={onRetry}>{t('retry')}</Button>
              </div>
            ) : !results ? (
              <ul className={`${styles.grid} ${layout === 'list' ? styles.list : ''}`}>
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i}>
                    <Card className={styles.skeleton}>
                      <div className={styles.skeletonHead}><Skeleton shape="circle" /><Skeleton width="60%" /></div>
                      <Skeleton /><Skeleton /><Skeleton width="70%" />
                    </Card>
                  </li>
                ))}
              </ul>
            ) : results.items.length === 0 ? (
              activeCount > 0 ? (
                <EmptyState
                  icon={<FontAwesomeIcon icon={faMagnifyingGlass} />}
                  title={t('empty.title')}
                  description={t('empty.text')}
                  action={<Button variant="secondary" size="sm" onClick={onClear}>{t('filters.clear')}</Button>}
                />
              ) : (
                <EmptyState icon={<FontAwesomeIcon icon={faMagnifyingGlass} />} title={t('noneYet.title')} description={t('noneYet.text')} />
              )
            ) : (
              <>
                <ul className={`${styles.grid} ${layout === 'list' ? styles.list : ''}`}>
                  {results.items.map((item) => <li key={item.id}>{renderItem(item, layout)}</li>)}
                </ul>
                {pages > 1 && (
                  <nav className={styles.pages} aria-label={t('pages.label')}>
                    <Button variant="secondary" size="sm" disabled={results.page <= 1} onClick={() => goToPage(results.page - 1)}>{t('pages.previous')}</Button>
                    <p>{t('pages.pageOf', { page: results.page, pages })}</p>
                    <Button variant="secondary" size="sm" disabled={results.page >= pages} onClick={() => goToPage(results.page + 1)}>{t('pages.next')}</Button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
};

export default BrowseLayout;
