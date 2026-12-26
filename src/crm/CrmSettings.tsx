import React, { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { CRM_ROLE_LABELS, CRM_ROLES, crmHomeRoute } from './crmRoles';
import { crmAccessMap, currentCrmSeat, isSuperAdmin } from './crmAccess';
import CrmDeskPeople from './CrmDeskPeople';
import { SEAT_SEES } from './CrmPeopleDialogs';

const NAV = [
  { id: 'people', label: 'People', hint: 'Job role, access, manager and projects for each person' },
  { id: 'seats', label: 'Access levels', hint: 'What each level can see and do' },
  { id: 'lost', label: 'Lost reasons', hint: 'The list sales pick from when a lead is lost' },
] as const;

type Section = (typeof NAV)[number]['id'];

const LOST_REASONS = [
  'Budget',
  'Price',
  'Location',
  'Project not suitable',
  'Bought elsewhere',
  'No response',
  'Not interested',
  'Duplicate',
  'Future requirement',
  'Other',
];

/** Sales CRM settings: people on the desk, what each seat sees, and the lost reasons. */
const CrmSettings: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [section, setSection] = useState<Section>('people');
  const access = crmAccessMap().settings;
  const canAdd = isSuperAdmin();
  const adding = canAdd && params.get('add') === '1';

  if (!access.read) return <Navigate to={crmHomeRoute(currentCrmSeat())} replace />;

  const active = NAV.find((n) => n.id === section) ?? NAV[0];
  const openAdd = () => {
    setSection('people');
    setParams({ add: '1' }, { replace: true });
  };

  return (
    <div className="crm-page crm-page--wide">
      <header className="crm-dsh__head crm-settings-top">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Settings</h1>
          <p className="crm-sub">Who works on the sales desk, and which leads they can open.</p>
        </div>
        {canAdd ? (
          <button type="button" className="crm-btn" onClick={openAdd}>
            Add person
          </button>
        ) : null}
      </header>

      <div className="crm-settings-shell">
        <nav className="crm-settings-nav" aria-label="Settings">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`crm-settings-nav__item${section === item.id ? ' is-active' : ''}`}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => setSection(item.id)}
            >
              <span className="crm-settings-nav__label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="crm-settings-panel" role="region" aria-labelledby="crm-settings-panel-title">
          <header className="crm-settings-panel__head">
            <h2 id="crm-settings-panel-title">{active.label}</h2>
            <p>{active.hint}</p>
          </header>

          {section === 'people' ? (
            <CrmDeskPeople
              readOnly={!access.write}
              adding={adding}
              startWith={params.get('person') || undefined}
              onAddClose={() => setParams({}, { replace: true })}
            />
          ) : null}

          {section === 'seats' ? (
            <dl className="crm-seats">
              {CRM_ROLES.map((role) => (
                <div key={role}>
                  <dt>{CRM_ROLE_LABELS[role]}</dt>
                  <dd>{SEAT_SEES[role]}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {section === 'lost' ? (
            <ul className="crm-seats crm-seats--plain">
              {LOST_REASONS.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default CrmSettings;
