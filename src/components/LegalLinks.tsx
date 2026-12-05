// Links to the main legal documents (BRQ-14 S2 step 4): website footer, registration wall, sign-in.
import { useI18n } from '../i18n';
import { Link } from '../lib/router';

export function LegalLinks({ className = 'legal-links', all = false }: { className?: string; all?: boolean }) {
  const { t, path } = useI18n();
  return (
    <nav className={className} aria-label={t('footerDocuments')}>
      <Link to={path('/legal?type=terms_of_service')}>{t('docTerms')}</Link>
      <Link to={path('/legal?type=privacy_policy')}>{t('docPrivacy')}</Link>
      <Link to={path('/legal?type=community_rules')}>{t('docCommunity')}</Link>
      {all && <Link to={path('/legal')}>{t('allDocuments')}</Link>}
    </nav>
  );
}
