/* ==========================================================================
   OSHE & BCP Studio — Application Logic & Document Generators
   ========================================================================== */

(function () {
  const DATA = window.OSHE_DATA;
  const STORAGE_KEY = 'oshe_bcp_studio_v1';

  const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

  function getDefaultState() {
    const rev = DATA.REVENUE_TIERS.sme;
    const ind = DATA.INDUSTRIES.fnb;
    return {
      lang: 'en',
      activeDocTab: 'policy',
      activeBiaTab: 'sec1',
      profile: {
        companyName: 'Syarikat Maju Jaya Sdn Bhd',
        ssmNo: '202301012345 (1501234-K)',
        ownerName: 'Ahmad Zulkifli',
        oshPic: 'Siti Nurhaliza (Ops Lead)',
        address: 'No. 18, Jalan Industri 3, Kawasan Perindustrian Kuantan, Pahang',
        industry: 'fnb',
        customIndustryDesc: '',
        workerScale: 'small',
        revenueTier: 'sme',
        maxDowntime: rev.defaultMaxDowntime,
        contractNote: rev.contractNote,
        tolerance: deepClone(rev.defaultThresholds),
        insurance: {
          workmen: { has: 'Yes', adequacy: 'Adequate' },
          property: { has: 'Yes', adequacy: 'Need to Revise' },
          liability: { has: 'No', adequacy: 'Not Covered' },
          bii: { has: 'No', adequacy: 'Not Covered' }
        }
      },
      diagnostic: {
        q_policy: 'no',
        q_osh_role: 'partial',
        q_hirarc_sop: 'no',
        q_training: 'partial',
        q_emergency: 'yes',
        q_bcp: 'no',
        q_insurance: 'no'
      },
      actionStatuses: {},
      customActions: [],
      coaching: {
        optIn: false,
        assistanceType: 'Report Review Only (7 Working Days)',
        date: '',
        time: '10:00 AM – 11:00 AM',
        notes: ''
      },
      sops: deepClone(ind.sops),
      hirarc: deepClone(ind.hirarc),
      trainingMatrix: deepClone(ind.training),
      trainingLogs: [
        { staff: 'Mohd Faizal', role: 'Supervisor', topic: 'OSH Coordinator / Induction Briefing', date: '2026-01-15', nextDue: '2027-01-15' },
        { staff: 'Nurul Aina', role: 'Operations Staff', topic: 'Fire Extinguisher & Emergency Exit Drill', date: '2026-02-10', nextDue: '2027-02-10' }
      ],
      biaFunctions: deepClone(ind.biaFunctions)
    };
  }

  let state = loadState();

  function loadState() {
    const def = getDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        profile: {
          ...def.profile,
          ...(parsed.profile || {}),
          tolerance: { ...def.profile.tolerance, ...(parsed.profile?.tolerance || {}) },
          insurance: { ...def.profile.insurance, ...(parsed.profile?.insurance || {}) }
        },
        diagnostic: { ...def.diagnostic, ...(parsed.diagnostic || {}) },
        coaching: { ...def.coaching, ...(parsed.coaching || {}) }
      };
    } catch {
      return def;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMtpdLabel(val) {
    const found = DATA.BIA_CHOICES.mtpdOptions.find((m) => Number(m.value) === Number(val));
    return found ? found.label : 'Within 24 hours';
  }

  function getEarliestMtpdVal(fn) {
    return Math.min(
      Number(fn.mtpdFin || 3),
      Number(fn.mtpdOps || 3),
      Number(fn.mtpdReg || 5),
      Number(fn.mtpdRep || 3)
    );
  }

  function getRiskMeta(l, s) {
    const score = Number(l) * Number(s);
    if (score >= 15) return { score, label: 'HIGH', cls: 'risk-high' };
    if (score >= 5) return { score, label: 'MEDIUM', cls: 'risk-med' };
    return { score, label: 'LOW', cls: 'risk-low' };
  }

  // ---------- Language Switcher ----------
  function applyI18n() {
    const dict = DATA.I18N[state.lang] || DATA.I18N.en;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    document.getElementById('langEn').classList.toggle('active', state.lang === 'en');
    document.getElementById('langBm').classList.toggle('active', state.lang === 'bm');
    document.getElementById('langEn').setAttribute('aria-pressed', state.lang === 'en');
    document.getElementById('langBm').setAttribute('aria-pressed', state.lang === 'bm');
  }

  function getIndustryDisplayName() {
    const ind = DATA.INDUSTRIES[state.profile.industry];
    if (state.profile.industry === 'others' && state.profile.customIndustryDesc.trim()) {
      return `Others: ${state.profile.customIndustryDesc.trim()}`;
    }
    return ind.name;
  }

  // ---------- Populate Profile Form ----------
  function syncProfileInputs() {
    const p = state.profile;
    document.getElementById('companyName').value = p.companyName;
    document.getElementById('ssmNo').value = p.ssmNo;
    document.getElementById('ownerName').value = p.ownerName;
    document.getElementById('oshPic').value = p.oshPic;
    document.getElementById('companyAddress').value = p.address;
    document.getElementById('industrySelect').value = p.industry;
    document.getElementById('customIndustryDesc').value = p.customIndustryDesc || '';
    document.getElementById('customIndustryWrap').hidden = p.industry !== 'others';
    document.getElementById('workerScaleSelect').value = p.workerScale;
    document.getElementById('revenueTierSelect').value = p.revenueTier;
    document.getElementById('maxDowntimeSelect').value = p.maxDowntime;
    document.getElementById('contractNote').value = p.contractNote;

    for (let i = 1; i <= 5; i++) {
      document.getElementById(`tol${i}`).value = p.tolerance[i] || '';
    }

    document.getElementById('coachingOptIn').checked = Boolean(state.coaching.optIn);
    document.getElementById('coachingFields').hidden = !state.coaching.optIn;
    document.getElementById('assistanceType').value = state.coaching.assistanceType || 'Report Review Only (7 Working Days)';
    document.getElementById('coachingDate').value = state.coaching.date || '';
    document.getElementById('coachingTime').value = state.coaching.time || '10:00 AM – 11:00 AM';
    document.getElementById('coachingNotes').value = state.coaching.notes || '';
  }

  function renderInsuranceList() {
    const ins = state.profile.insurance;
    const el = document.getElementById('insuranceCoverageList');
    el.innerHTML = DATA.INSURANCE_TYPES.map((item) => {
      const cur = ins[item.id] || { has: 'No', adequacy: 'Not Covered' };
      return `
        <div class="insurance-row">
          <div class="insurance-row-label">
            <strong>${esc(item.label)}</strong>
            <span>${esc(item.hint)}</span>
          </div>
          <select data-ins-id="${item.id}" data-ins-field="has">
            <option value="Yes" ${cur.has === 'Yes' ? 'selected' : ''}>Yes</option>
            <option value="No" ${cur.has === 'No' ? 'selected' : ''}>No</option>
          </select>
          <select data-ins-id="${item.id}" data-ins-field="adequacy">
            <option value="Adequate" ${cur.adequacy === 'Adequate' ? 'selected' : ''}>Adequate</option>
            <option value="Need to Revise" ${cur.adequacy === 'Need to Revise' ? 'selected' : ''}>Need to Revise</option>
            <option value="Not Covered" ${cur.adequacy === 'Not Covered' ? 'selected' : ''}>Not Covered</option>
          </select>
        </div>
      `;
    }).join('');

    el.querySelectorAll('select[data-ins-id]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const id = sel.dataset.insId;
        const field = sel.dataset.insField;
        if (!state.profile.insurance[id]) state.profile.insurance[id] = { has: 'No', adequacy: 'Not Covered' };
        state.profile.insurance[id][field] = sel.value;
        if (field === 'has' && sel.value === 'No') {
          state.profile.insurance[id].adequacy = 'Not Covered';
        } else if (field === 'has' && sel.value === 'Yes' && state.profile.insurance[id].adequacy === 'Not Covered') {
          state.profile.insurance[id].adequacy = 'Need to Revise';
        }
        saveState();
        renderInsuranceList();
        renderRiskReport();
        renderActionPlan();
      });
    });
  }

  // ---------- Render Hero Summary ----------
  function renderHeroSummary() {
    const scale = DATA.WORKER_SCALES[state.profile.workerScale];
    const rev = DATA.REVENUE_TIERS[state.profile.revenueTier];
    const el = document.getElementById('heroActiveSummary');
    el.innerHTML = `
      <strong>Active Profile:</strong> ${esc(state.profile.companyName)}<br/>
      <strong>Sector:</strong> ${esc(getIndustryDisplayName())} · <strong>Scale:</strong> ${esc(scale.label)}<br/>
      <strong>Max Bearable Loss (Major):</strong> ${esc(state.profile.tolerance[4])} · <strong>MTPD Target:</strong> ${esc(state.profile.maxDowntime)}<br/>
      <strong>Revenue Tier:</strong> ${esc(rev.label)}
    `;
  }

  // ---------- Step 2: Risk Diagnostic, Report & Action Plan ----------
  function computeRiskEvaluation() {
    const d = state.diagnostic;
    const p = state.profile;
    let points = 0;
    const maxPoints = DATA.DIAGNOSTIC_QUESTIONS.length * 2;
    const reasons = [];

    DATA.DIAGNOSTIC_QUESTIONS.forEach((q) => {
      const ans = d[q.id] || 'no';
      if (ans === 'yes') points += 2;
      else if (ans === 'partial') {
        points += 1;
        reasons.push(`Partial gap: ${q.why}`);
      } else {
        reasons.push(`Missing control: ${q.why}`);
      }
    });

    const insGaps = DATA.INSURANCE_TYPES.filter((item) => {
      const cur = p.insurance[item.id];
      return !cur || cur.has === 'No' || cur.adequacy !== 'Adequate';
    });
    if (insGaps.length > 0) {
      reasons.push(`Insurance exposure: ${insGaps.map((g) => g.label).join(', ')} marked Not Covered or Need to Revise.`);
    }

    if (p.workerScale !== 'micro' && (d.q_osh_role || 'no') !== 'yes') {
      reasons.push(`Scale compliance alert (${DATA.WORKER_SCALES[p.workerScale].label}): ${DATA.WORKER_SCALES[p.workerScale].oshRole} is mandatory under OSHA.`);
    }

    const scorePct = Math.round((points / maxPoints) * 100);
    let band = { cls: 'band-high', label: 'HIGH RISK · Urgent Gaps Found' };
    if (scorePct >= 80 && insGaps.length === 0) band = { cls: 'band-low', label: 'LOW RISK · Well Positioned' };
    else if (scorePct >= 50) band = { cls: 'band-med', label: 'MODERATE RISK · Action Required' };

    return { scorePct, band, reasons, insGaps };
  }

  function renderDiagnosticQuestions() {
    const el = document.getElementById('diagnosticQuestionsList');
    el.innerHTML = DATA.DIAGNOSTIC_QUESTIONS.map((q) => {
      const ans = state.diagnostic[q.id] || 'no';
      return `
        <div class="diag-q-item">
          <div class="diag-q-head">
            <strong>${esc(q.question)}</strong>
            <div class="diag-pills">
              <button type="button" class="diag-pill ${ans === 'yes' ? 'active' : ''}" data-qid="${q.id}" data-val="yes">Yes</button>
              <button type="button" class="diag-pill ${ans === 'partial' ? 'active' : ''}" data-qid="${q.id}" data-val="partial">Partial</button>
              <button type="button" class="diag-pill ${ans === 'no' ? 'active' : ''}" data-qid="${q.id}" data-val="no">No</button>
            </div>
          </div>
          <div class="diag-q-why">${esc(q.why)}</div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('.diag-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.diagnostic[btn.dataset.qid] = btn.dataset.val;
        saveState();
        renderDiagnosticQuestions();
        renderRiskReport();
        renderActionPlan();
      });
    });
  }

  function renderRiskReport() {
    const res = computeRiskEvaluation();
    const box = document.getElementById('riskReportBox');
    const reasonsHtml = res.reasons.length
      ? `<ul class="risk-reasons-list">${res.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`
      : `<p class="helper-text" style="color:var(--accent-emerald); font-weight:600;">Great job! No major compliance or insurance gaps detected. Keep your training logs and annual BIA drills updated.</p>`;

    box.innerHTML = `
      <div class="card-title-row">
        <h3>Company Risk Status Report</h3>
        <span class="mono-pill">${esc(getIndustryDisplayName())}</span>
      </div>
      <div class="risk-score-banner ${res.band.cls}">
        <div>
          <span style="font-size:0.78rem; font-weight:700; display:block;">Readiness Score</span>
          <strong>${res.scorePct}%</strong>
        </div>
        <div style="text-align:right;">
          <strong>${esc(res.band.label)}</strong>
          <span style="font-size:0.78rem; display:block;">Max Bearable Loss: ${esc(state.profile.tolerance[4])}</span>
        </div>
      </div>
      <strong style="font-size:0.9rem;">Why your company is at risk:</strong>
      ${reasonsHtml}
    `;
  }

  function buildActionItems() {
    const items = [];
    DATA.DIAGNOSTIC_QUESTIONS.forEach((q) => {
      const ans = state.diagnostic[q.id] || 'no';
      if (ans !== 'yes') {
        if (q.actionApp) {
          items.push({
            id: `app_${q.id}`,
            type: 'In-App Doc',
            title: q.actionApp.title,
            owner: state.profile.oshPic,
            priority: q.actionApp.priority,
            target: q.actionApp.target,
            tab: q.actionApp.tab
          });
        }
        if (q.actionExt) {
          items.push({
            id: `ext_${q.id}`,
            type: 'External Action',
            title: q.actionExt.title,
            owner: q.actionExt.owner,
            priority: q.actionExt.priority
          });
        }
      }
    });

    DATA.INSURANCE_TYPES.forEach((ins) => {
      const cur = state.profile.insurance[ins.id];
      if (!cur || cur.has === 'No' || cur.adequacy !== 'Adequate') {
        items.push({
          id: `ins_${ins.id}`,
          type: 'Insurance',
          title: `${cur?.has === 'No' ? 'Purchase' : 'Revise'} ${ins.label} (${cur?.adequacy || 'Not Covered'})`,
          owner: state.profile.ownerName,
          priority: 'High'
        });
      }
    });

    (state.customActions || []).forEach((ca, idx) => {
      items.push({
        id: `cust_${idx}`,
        type: 'Custom',
        title: ca.title,
        owner: ca.owner,
        priority: ca.priority,
        customIdx: idx
      });
    });

    return items;
  }

  function renderActionPlan() {
    const items = buildActionItems();
    const tbody = document.getElementById('actionPlanBody');
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--accent-emerald); font-weight:700;">All diagnostic &amp; insurance checks passed! Add custom follow-ups anytime.</td></tr>`;
      return;
    }

    tbody.innerHTML = items.map((it, idx) => {
      const st = state.actionStatuses[it.id] || 'Pending';
      const typeCls = it.type === 'In-App Doc' ? 'risk-low' : (it.type === 'Insurance' ? 'risk-high' : 'risk-med');
      const goBtn = it.target
        ? `<button type="button" class="btn-mini btn-accent" data-jump-target="${it.target}" data-jump-tab="${it.tab || ''}">Open in App →</button>`
        : (it.customIdx !== undefined ? `<button type="button" class="btn-mini btn-danger" data-del-action="${it.customIdx}">×</button>` : `<span class="doc-meta">Offline / External</span>`);

      return `
        <tr>
          <td>${idx + 1}</td>
          <td><span class="risk-pill ${typeCls}">${esc(it.type)}</span></td>
          <td><strong>${esc(it.title)}</strong></td>
          <td>${esc(it.owner)}</td>
          <td>${esc(it.priority)}</td>
          <td>
            <select data-action-status="${esc(it.id)}">
              <option value="Pending" ${st === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="In Progress" ${st === 'In Progress' ? 'selected' : ''}>In Progress</option>
              <option value="Done" ${st === 'Done' ? 'selected' : ''}>Done</option>
            </select>
          </td>
          <td>${goBtn}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('select[data-action-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        state.actionStatuses[sel.dataset.actionStatus] = sel.value;
        saveState();
      });
    });

    tbody.querySelectorAll('[data-jump-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.jumpTab;
        if (tab) {
          const tabBtn = document.querySelector(`[data-doc-tab="${tab}"]`);
          if (tabBtn) tabBtn.click();
        }
        document.querySelector(btn.dataset.jumpTarget)?.scrollIntoView({ behavior: 'smooth' });
      });
    });

    tbody.querySelectorAll('[data-del-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customActions.splice(Number(btn.dataset.delAction), 1);
        saveState();
        renderActionPlan();
      });
    });
  }

  function renderOpsFailureStudy() {
    const study = DATA.OPS_FAILURE_STUDY[state.profile.workerScale] || DATA.OPS_FAILURE_STUDY.small;
    const box = document.getElementById('opsFailureStudyBox');
    box.innerHTML = `
      <div class="card-title-row">
        <h3>Why Micro &amp; SMEs Fail Operationally</h3>
        <span class="mono-pill">${esc(study.segment)}</span>
      </div>
      <p class="helper-text">Our focus is <strong>operational survival</strong> (not deep financial accounting). Based on your scale, watch out for these operational failure traps:</p>
      <ul class="risk-reasons-list">
        ${study.whyFail.map((item) => `<li>${esc(item)}</li>`).join('')}
      </ul>
      <div class="ops-plan-box">
        <strong>Custom Operational Plan:</strong> ${esc(study.customPlan)}
        <div style="margin-top:6px; font-size:0.78rem; color:var(--ink-secondary);"><em>Note: If deeper financial restructuring or specialized legal/tax input is needed, we can bring in a Subject Matter Expert (SME) during the review stage.</em></div>
      </div>
    `;
  }

  function buildCoachingReportText() {
    const res = computeRiskEvaluation();
    const p = state.profile;
    const actions = buildActionItems().slice(0, 8).map((a, i) => `${i + 1}. [${a.type}] ${a.title} (${state.actionStatuses[a.id] || 'Pending'})`).join('\n');
    return [
      `START IT RIGHT! — 7-WORKING-DAY RISK REPORT REVIEW`,
      `Company: ${p.companyName} (${p.ssmNo})`,
      `Owner / PIC: ${p.ownerName} / ${p.oshPic}`,
      `Industry: ${getIndustryDisplayName()}`,
      `Scale: ${DATA.WORKER_SCALES[p.workerScale].label} | Revenue: ${DATA.REVENUE_TIERS[p.revenueTier].label}`,
      `Max Bearable Loss (Major): ${p.tolerance[4]} | MTPD: ${p.maxDowntime}`,
      `Readiness Score: ${res.scorePct}% (${res.band.label})`,
      ``,
      `Review SLA: Up to 7 working days for initial operational review`,
      `Requested Follow-Up Assistance (if needed): ${state.coaching.assistanceType || 'Report Review Only (7 Working Days)'}`,
      `Preferred Follow-Up Date: ${state.coaching.date || 'To be confirmed after 7-day review'} @ ${state.coaching.time}`,
      `Key Operational Questions: ${state.coaching.notes || 'General operational & OSHE/BCP review'}`,
      ``,
      `Key Risk Findings:`,
      ...res.reasons.map((r) => `- ${r}`),
      ``,
      `Top Follow-Up Action Items:`,
      actions || '- None'
    ].join('\n');
  }

  // ---------- Render Legal Radar ----------
  function renderLegalRadar() {
    const ind = DATA.INDUSTRIES[state.profile.industry];
    const scale = DATA.WORKER_SCALES[state.profile.workerScale];
    const container = document.getElementById('legalRadarContainer');

    const scaleCards = scale.legalTriggers.map((t) => {
      const badgeCls = t.status.toLowerCase().includes('mandatory') ? 'status-mandatory' : 'status-recommended';
      return `
        <article class="clay-card legal-card">
          <div class="legal-card-head">
            <h4>${esc(t.title)}</h4>
            <span class="legal-status ${badgeCls}">${esc(t.status)}</span>
          </div>
          <span class="legal-authority">Scale Trigger · ${esc(scale.label)}</span>
          <p>${esc(t.summary)}</p>
        </article>
      `;
    });

    const indCards = ind.legalRequirements.map((r) => `
      <article class="clay-card legal-card">
        <div class="legal-card-head">
          <h4>${esc(r.act)}</h4>
          <span class="legal-status status-industry">${esc(r.authority)}</span>
        </div>
        <span class="legal-authority">Industry Requirement · ${esc(ind.name)}</span>
        <p>${esc(r.requirement)}</p>
      </article>
    `);

    container.innerHTML = scaleCards.join('') + indCards.join('');
  }

  // ---------- Render OSHE Documents ----------
  function renderPolicyPane() {
    const p = state.profile;
    const ind = DATA.INDUSTRIES[p.industry];
    const scale = DATA.WORKER_SCALES[p.workerScale];
    const today = new Date().toISOString().slice(0, 10);

    document.getElementById('pane-policy').innerHTML = `
      <div class="doc-header-bar no-print">
        <div>
          <h3>Occupational Safety, Health &amp; Environment (OSHE) Policy</h3>
          <span class="doc-meta">OSHA 1994 Sec 16 Compliant · Auto-customized for ${esc(ind.name)}</span>
        </div>
        <button type="button" class="btn-mini btn-accent" onclick="window.print()">Print Policy</button>
      </div>
      <div class="policy-sheet" id="printablePolicy">
        <h4>Occupational Safety, Health &amp; Environment (OSHE) Policy</h4>
        <div class="policy-company-sub">
          <strong>${esc(p.companyName)}</strong> ${p.ssmNo ? `(${esc(p.ssmNo)})` : ''}<br/>
          ${esc(p.address)}
        </div>
        <p><strong>${esc(p.companyName)}</strong> is committed to providing and maintaining a safe, healthy, and environmentally responsible workplace for all employees, contractors, customers, and visitors in our <strong>${esc(ind.name)}</strong> operations.</p>
        <p>In line with the <strong>Occupational Safety and Health Act 1994 (Amendment 2022)</strong> and applicable Malaysian regulations, management pledges to:</p>
        <ul class="policy-list">
          <li>Focus operational controls on <strong>${esc(ind.policyFocus)}</strong></li>
          <li>Maintain systematic Hazard Identification, Risk Assessment &amp; Risk Control (<strong>HIRARC</strong>) and clear Standard Operating Procedures (<strong>SOPs</strong>) for all critical tasks.</li>
          <li>Appoint and empower our <strong>${esc(scale.oshRole)}</strong> (<em>PIC: ${esc(p.oshPic)}</em>) to oversee daily compliance, inspections, and incident reporting.</li>
          <li>Provide appropriate Personal Protective Equipment (PPE), safety induction, and ongoing job-specific training to all workers.</li>
          <li>Maintain emergency preparedness and Business Continuity readiness to protect life, assets, and service continuity.</li>
        </ul>
        <p>Every employee has the duty to follow safety rules, use provided PPE, and report hazards or near-misses immediately without fear of reprisal. This policy shall be reviewed annually.</p>
        <div class="signature-block">
          <div>
            <div class="sig-line">
              <strong>${esc(p.ownerName)}</strong><br/>
              Owner / Managing Director · Date: ${today}
            </div>
          </div>
          <div>
            <div class="sig-line">
              <strong>${esc(p.oshPic)}</strong><br/>
              OSH Coordinator / Safety PIC · Date: ${today}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSopPane() {
    const ind = DATA.INDUSTRIES[state.profile.industry];
    const cardsHtml = state.sops.map((sop, idx) => `
      <div class="sop-card">
        <div class="sop-head">
          <div>
            <span class="sop-id">${esc(sop.id)}</span>
            <h4 style="margin-top:6px;">${esc(sop.title)}</h4>
            <span class="doc-meta">Scope: ${esc(sop.scope)}</span>
          </div>
          <button type="button" class="btn-mini btn-danger no-print" data-del-sop="${idx}">Remove</button>
        </div>
        <div class="sop-ppe"><strong>Required PPE:</strong> ${esc(sop.ppe)}</div>
        <ol class="sop-steps">
          ${sop.steps.map((st) => `<li>${esc(st)}</li>`).join('')}
        </ol>
        <div class="sop-emergency">Emergency Action: ${esc(sop.emergency)}</div>
      </div>
    `).join('');

    document.getElementById('pane-sop').innerHTML = `
      <div class="doc-header-bar no-print">
        <div>
          <h3>Standard Operating Procedures (SOPs)</h3>
          <span class="doc-meta">${state.sops.length} Industry SOPs loaded for ${esc(ind.name)}</span>
        </div>
      </div>
      <div class="sop-grid">${cardsHtml}</div>
      <div class="inline-add-bar no-print">
        <input type="text" id="newSopTitle" placeholder="New SOP Title (e.g. Forklift Battery Charging)" />
        <input type="text" id="newSopPpe" placeholder="Required PPE (e.g. Safety boots, goggles)" />
        <input type="text" id="newSopStep" placeholder="Key step / procedure..." />
        <button type="button" class="btn-mini btn-accent" id="addSopBtn">+ Add SOP</button>
      </div>
    `;

    document.querySelectorAll('[data-del-sop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.sops.splice(Number(btn.dataset.delSop), 1);
        saveState();
        renderSopPane();
      });
    });

    document.getElementById('addSopBtn').addEventListener('click', () => {
      const title = document.getElementById('newSopTitle').value.trim();
      const ppe = document.getElementById('newSopPpe').value.trim() || 'Standard workplace PPE';
      const step = document.getElementById('newSopStep').value.trim() || 'Follow supervisor briefing before starting task.';
      if (!title) return;
      state.sops.push({
        id: `SOP-CUST-0${state.sops.length + 1}`,
        title,
        scope: 'All relevant staff',
        ppe,
        steps: [step],
        emergency: 'Stop work immediately, notify supervisor / OSH Coordinator, and call 999 if injured.'
      });
      saveState();
      renderSopPane();
    });
  }

  function renderHirarcPane() {
    const rowsHtml = state.hirarc.map((row, idx) => {
      const rm = getRiskMeta(row.l, row.s);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><input type="text" value="${esc(row.activity)}" data-hirarc="${idx}" data-field="activity" /></td>
          <td><input type="text" value="${esc(row.hazard)}" data-hirarc="${idx}" data-field="hazard" /></td>
          <td><input type="text" value="${esc(row.effect)}" data-hirarc="${idx}" data-field="effect" /></td>
          <td><input type="text" value="${esc(row.controls)}" data-hirarc="${idx}" data-field="controls" /></td>
          <td>
            <select data-hirarc="${idx}" data-field="l">
              ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(row.l) === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </td>
          <td>
            <select data-hirarc="${idx}" data-field="s">
              ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(row.s) === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </td>
          <td><span class="risk-pill ${rm.cls}">${rm.score} · ${rm.label}</span></td>
          <td><input type="text" value="${esc(row.addControl)}" data-hirarc="${idx}" data-field="addControl" /></td>
          <td><input type="text" value="${esc(row.pic)}" data-hirarc="${idx}" data-field="pic" /></td>
          <td class="no-print"><button type="button" class="btn-mini btn-danger" data-del-hirarc="${idx}">×</button></td>
        </tr>
      `;
    }).join('');

    document.getElementById('pane-hirarc').innerHTML = `
      <div class="doc-header-bar no-print">
        <div>
          <h3>HIRARC Risk Assessment Register</h3>
          <span class="doc-meta">DOSH Guidelines · Risk = Likelihood (1–5) × Severity (1–5). Low (1–4), Medium (5–12), High (15–25).</span>
        </div>
        <button type="button" class="btn-mini btn-accent" id="addHirarcBtn">+ Add Hazard Row</button>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Work Activity</th>
              <th>Hazard</th>
              <th>Potential Effect</th>
              <th>Existing Controls</th>
              <th>L</th>
              <th>S</th>
              <th>Risk</th>
              <th>Additional Control</th>
              <th>PIC</th>
              <th class="no-print">Del</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    document.querySelectorAll('[data-hirarc]').forEach((el) => {
      el.addEventListener('change', () => {
        const idx = Number(el.dataset.hirarc);
        const field = el.dataset.field;
        state.hirarc[idx][field] = (field === 'l' || field === 's') ? Number(el.value) : el.value;
        saveState();
        renderHirarcPane();
      });
    });

    document.querySelectorAll('[data-del-hirarc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.hirarc.splice(Number(btn.dataset.delHirarc), 1);
        saveState();
        renderHirarcPane();
      });
    });

    document.getElementById('addHirarcBtn').addEventListener('click', () => {
      state.hirarc.push({
        activity: 'New work task',
        hazard: 'Describe hazard',
        effect: 'Potential injury',
        controls: 'Basic PPE / briefing',
        l: 2,
        s: 3,
        addControl: 'Supervisor inspection',
        pic: state.profile.oshPic
      });
      saveState();
      renderHirarcPane();
    });
  }

  function renderTrainingPane() {
    const matrixRows = state.trainingMatrix.map((t, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${esc(t.topic)}</strong></td>
        <td>${esc(t.role)}</td>
        <td>${esc(t.freq)}</td>
        <td><span class="doc-meta">${esc(t.basis)}</span></td>
      </tr>
    `).join('');

    const logRows = state.trainingLogs.map((log, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><input type="text" value="${esc(log.staff)}" data-tlog="${idx}" data-field="staff" /></td>
        <td><input type="text" value="${esc(log.role)}" data-tlog="${idx}" data-field="role" /></td>
        <td><input type="text" value="${esc(log.topic)}" data-tlog="${idx}" data-field="topic" /></td>
        <td><input type="date" value="${esc(log.date)}" data-tlog="${idx}" data-field="date" /></td>
        <td><input type="date" value="${esc(log.nextDue)}" data-tlog="${idx}" data-field="nextDue" /></td>
        <td class="no-print"><button type="button" class="btn-mini btn-danger" data-del-tlog="${idx}">×</button></td>
      </tr>
    `).join('');

    document.getElementById('pane-training').innerHTML = `
      <div class="doc-header-bar no-print">
        <div>
          <h3>Basic Training Matrix &amp; Attendance Record</h3>
          <span class="doc-meta">Keep signed training &amp; induction proof for DOSH / KKM / Client audits.</span>
        </div>
      </div>

      <h4 style="margin-bottom:10px;">A. Recommended Annual Training Matrix</h4>
      <div class="table-scroll" style="margin-bottom:24px;">
        <table class="data-table">
          <thead>
            <tr><th>#</th><th>Training / Certification</th><th>Target Staff</th><th>Frequency</th><th>Legal / Standard Basis</th></tr>
          </thead>
          <tbody>${matrixRows}</tbody>
        </table>
      </div>

      <div class="bia-toolbar" style="margin-bottom:10px;">
        <h4 style="margin:0;">B. Staff Training &amp; Induction Attendance Log</h4>
        <button type="button" class="btn-mini btn-accent no-print" id="addTlogBtn">+ Record Staff Training</button>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>#</th><th>Staff Name</th><th>Role</th><th>Training / Briefing Topic</th><th>Date Completed</th><th>Next Refresher</th><th class="no-print">Del</th></tr>
          </thead>
          <tbody>${logRows}</tbody>
        </table>
      </div>
    `;

    document.querySelectorAll('[data-tlog]').forEach((el) => {
      el.addEventListener('change', () => {
        state.trainingLogs[Number(el.dataset.tlog)][el.dataset.field] = el.value;
        saveState();
      });
    });

    document.querySelectorAll('[data-del-tlog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trainingLogs.splice(Number(btn.dataset.delTlog), 1);
        saveState();
        renderTrainingPane();
      });
    });

    document.getElementById('addTlogBtn').addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
      state.trainingLogs.push({
        staff: 'New Staff Name',
        role: 'Operations',
        topic: state.trainingMatrix[0]?.topic || 'Safety Induction',
        date: today,
        nextDue: nextYear
      });
      saveState();
      renderTrainingPane();
    });
  }

  // ---------- Render BIA 7-Section Workbook ----------
  function renderBiaKpis() {
    const fns = state.biaFunctions;
    const cbfCount = fns.filter((f) => f.criticality.startsWith('Critical')).length;
    const spofCount = fns.filter((f) => f.spofYes.startsWith('Yes')).length;
    const minMtpdVal = fns.length ? Math.min(...fns.map(getEarliestMtpdVal)) : 3;

    document.getElementById('biaKpiStrip').innerHTML = `
      <div class="bia-kpi"><span>Total Business Functions</span><strong>${fns.length}</strong></div>
      <div class="bia-kpi"><span>Critical Functions (CBF)</span><strong>${cbfCount}</strong></div>
      <div class="bia-kpi"><span>Earliest Overall MTPD</span><strong>${esc(getMtpdLabel(minMtpdVal))}</strong></div>
      <div class="bia-kpi"><span>Single Points of Failure</span><strong>${spofCount} Alert(s)</strong></div>
    `;
  }

  function selectOptions(arr, current) {
    return arr.map((opt) => {
      const val = typeof opt === 'object' ? opt.value : opt;
      const lbl = typeof opt === 'object' ? opt.label : opt;
      const selected = String(val) === String(current) ? 'selected' : '';
      return `<option value="${esc(val)}" ${selected}>${esc(lbl)}</option>`;
    }).join('');
  }

  function renderBiaSection() {
    renderBiaKpis();
    const tab = state.activeBiaTab;
    const titleEl = document.getElementById('biaActiveSectionTitle');
    const hintEl = document.getElementById('biaActiveSectionHint');
    const wrap = document.getElementById('biaTableContainer');
    const C = DATA.BIA_CHOICES;
    const fns = state.biaFunctions;

    const metaMap = {
      sec1: ['Section 1: Business Function & Criticality', 'Rate Impact Severity (1–5) & MTPD; Overall MTPD auto-calculates from the earliest severe impact.'],
      sec2: ['Section 2: System / Software Dependencies', 'Identify POS, ERP, cloud tools, and whether a manual/offline workaround exists.'],
      sec3: ['Section 3: Third-Party & Vendor / Contractor Dependencies', 'External suppliers, utilities, cloud hosts, SLA availability, and backup vendors.'],
      sec4: ['Section 4: Internal Upstream Dependencies', 'Internal departments providing inputs, transfer method, frequency, and volume.'],
      sec5: ['Section 5: Sensitive Data Handling & Regulatory', 'PDPA, LHDN, DOSH, KKM data, downtime notification requirements & penalties.'],
      sec6: ['Section 6: Staffing & Single Points of Failure (SPOF)', 'Normal vs Minimum staffing required during disruption and reliance on key individuals.'],
      sec7: ['Section 7: Continuity Workaround Strategy & BCP', 'Alternative process, critical resources, sustainable duration, % volume & test status.'],
      appendix: ['Appendix: Impact Severity Matrix (Custom Financial Tolerance)', 'Your customized RM financial thresholds alongside Operational, Regulatory & Reputational criteria.']
    };

    titleEl.textContent = metaMap[tab][0];
    hintEl.textContent = metaMap[tab][1];

    if (tab === 'appendix') {
      const t = state.profile.tolerance;
      wrap.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Severity Rating</th>
                <th>1. Financial Loss (Your Custom Threshold)</th>
                <th>2. Operational Impact</th>
                <th>3. Regulatory / Legal</th>
                <th>4. Reputational</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><span class="risk-pill risk-low">1 - Insignificant</span></td><td><strong>${esc(t[1])}</strong></td><td>Negligible delay (&lt;1 hr), easily absorbed</td><td>No breach or inquiry</td><td>No external complaint</td></tr>
              <tr><td><span class="risk-pill risk-low">2 - Minor</span></td><td><strong>${esc(t[2])}</strong></td><td>Minor slowdown in 1 area; workaround available</td><td>Minor admin query, no fine</td><td>Isolated customer complaint</td></tr>
              <tr><td><span class="risk-pill risk-med">3 - Moderate</span></td><td><strong>${esc(t[3])}</strong></td><td>Noticeable service disruption; backlog builds</td><td>Formal warning / audit finding</td><td>Local social media / repeat complaints</td></tr>
              <tr><td><span class="risk-pill risk-high">4 - Major (Max Bearable)</span></td><td><strong>${esc(t[4])}</strong></td><td>Core function halted; threatens payroll/SLA</td><td>Fine / compound / temporary stop-work</td><td>Loss of key B2B client / public backlash</td></tr>
              <tr><td><span class="risk-pill risk-high">5 - Catastrophic</span></td><td><strong>${esc(t[5])}</strong></td><td>Total business stoppage; cannot recover without aid</td><td>Licence revocation / prosecution</td><td>Permanent brand/closure damage</td></tr>
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    let html = '<div class="table-scroll"><table class="data-table">';

    if (tab === 'sec1') {
      html += `<thead><tr>
        <th>#</th><th>Business Function</th><th>Description</th><th>Impact of Disruption</th>
        <th>Fin Sev</th><th>Ops Sev</th><th>Reg Sev</th><th>Rep Sev</th>
        <th>Fin MTPD</th><th>Ops MTPD</th><th>Reg MTPD</th><th>Rep MTPD</th>
        <th>Earliest Overall MTPD</th><th>RTO</th><th>RPO</th><th>Criticality</th><th class="no-print">Del</th>
      </tr></thead><tbody>`;
      fns.forEach((f, i) => {
        const earliest = getMtpdLabel(getEarliestMtpdVal(f));
        html += `<tr>
          <td>${i + 1}</td>
          <td><input type="text" value="${esc(f.name)}" data-bia="${i}" data-field="name" /></td>
          <td><textarea data-bia="${i}" data-field="description">${esc(f.description)}</textarea></td>
          <td><textarea data-bia="${i}" data-field="impactDesc">${esc(f.impactDesc)}</textarea></td>
          <td><select data-bia="${i}" data-field="sevFin">${selectOptions(C.impactRatings, f.sevFin)}</select></td>
          <td><select data-bia="${i}" data-field="sevOps">${selectOptions(C.impactRatings, f.sevOps)}</select></td>
          <td><select data-bia="${i}" data-field="sevReg">${selectOptions(C.impactRatings, f.sevReg)}</select></td>
          <td><select data-bia="${i}" data-field="sevRep">${selectOptions(C.impactRatings, f.sevRep)}</select></td>
          <td><select data-bia="${i}" data-field="mtpdFin">${selectOptions(C.mtpdOptions, f.mtpdFin)}</select></td>
          <td><select data-bia="${i}" data-field="mtpdOps">${selectOptions(C.mtpdOptions, f.mtpdOps)}</select></td>
          <td><select data-bia="${i}" data-field="mtpdReg">${selectOptions(C.mtpdOptions, f.mtpdReg)}</select></td>
          <td><select data-bia="${i}" data-field="mtpdRep">${selectOptions(C.mtpdOptions, f.mtpdRep)}</select></td>
          <td><span class="risk-pill risk-med">${esc(earliest)}</span></td>
          <td><select data-bia="${i}" data-field="rto">${selectOptions(C.rtoOptions, f.rto)}</select></td>
          <td><select data-bia="${i}" data-field="rpo">${selectOptions(C.rpoOptions, f.rpo)}</select></td>
          <td><select data-bia="${i}" data-field="criticality">${selectOptions(C.criticalityOptions, f.criticality)}</select></td>
          <td class="no-print"><button type="button" class="btn-mini btn-danger" data-del-bia="${i}">×</button></td>
        </tr>`;
      });
    } else if (tab === 'sec2') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>System / Software</th><th>Key Tasks Performed</th><th>Workaround Available?</th><th>Workaround Description</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><input type="text" value="${esc(f.system)}" data-bia="${i}" data-field="system" /></td>
          <td><textarea data-bia="${i}" data-field="systemDesc">${esc(f.systemDesc)}</textarea></td>
          <td><select data-bia="${i}" data-field="sysWorkaroundAvail">${selectOptions(C.availabilityOptions, f.sysWorkaroundAvail)}</select></td>
          <td><textarea data-bia="${i}" data-field="sysWorkaroundDesc">${esc(f.sysWorkaroundDesc)}</textarea></td>
        </tr>`;
      });
    } else if (tab === 'sec3') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>Vendor / Contractor</th><th>Product / Service Provided</th><th>SLA / Uptime Guarantee?</th><th>Backup Vendor Available?</th><th>Alternative Vendor Details</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><input type="text" value="${esc(f.vendor)}" data-bia="${i}" data-field="vendor" /></td>
          <td><textarea data-bia="${i}" data-field="vendorService">${esc(f.vendorService)}</textarea></td>
          <td><select data-bia="${i}" data-field="vendorSla">${selectOptions(C.availabilityOptions, f.vendorSla)}</select></td>
          <td><select data-bia="${i}" data-field="altVendorAvail">${selectOptions(C.availabilityOptions, f.altVendorAvail)}</select></td>
          <td><textarea data-bia="${i}" data-field="altVendorDesc">${esc(f.altVendorDesc)}</textarea></td>
        </tr>`;
      });
    } else if (tab === 'sec4') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>Internal Dept / Unit</th><th>Input Provided</th><th>Transfer Method</th><th>Frequency</th><th>Volume</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><input type="text" value="${esc(f.internalDept)}" data-bia="${i}" data-field="internalDept" /></td>
          <td><textarea data-bia="${i}" data-field="internalInput">${esc(f.internalInput)}</textarea></td>
          <td><select data-bia="${i}" data-field="transferMethod">${selectOptions(C.transferMethods, f.transferMethod)}</select></td>
          <td><select data-bia="${i}" data-field="transferFreq">${selectOptions(C.transferFrequencies, f.transferFreq)}</select></td>
          <td><select data-bia="${i}" data-field="inputVol">${selectOptions(C.inputVolumes, f.inputVol)}</select></td>
        </tr>`;
      });
    } else if (tab === 'sec5') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>Sensitive Data Details</th><th>Regulatory Body</th><th>PIC / DPO</th><th>Downtime Notification?</th><th>Timeframe</th><th>Penalties</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><textarea data-bia="${i}" data-field="sensitiveData">${esc(f.sensitiveData)}</textarea></td>
          <td><input type="text" value="${esc(f.regBody)}" data-bia="${i}" data-field="regBody" /></td>
          <td><input type="text" value="${esc(f.picData)}" data-bia="${i}" data-field="picData" /></td>
          <td><select data-bia="${i}" data-field="downtimeNotif">${selectOptions(C.availabilityOptions, f.downtimeNotif)}</select></td>
          <td><input type="text" value="${esc(f.notifTimeframe)}" data-bia="${i}" data-field="notifTimeframe" /></td>
          <td><input type="text" value="${esc(f.penaltyDetails)}" data-bia="${i}" data-field="penaltyDetails" /></td>
        </tr>`;
      });
    } else if (tab === 'sec6') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>Normal Staff</th><th>Min Staff Required</th><th>Reliance on Key Individual (SPOF)?</th><th>Key Individual &amp; Mitigation Details</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><input type="number" min="1" value="${esc(f.normalStaff)}" data-bia="${i}" data-field="normalStaff" /></td>
          <td><input type="number" min="1" value="${esc(f.minStaff)}" data-bia="${i}" data-field="minStaff" /></td>
          <td><select data-bia="${i}" data-field="spofYes">${selectOptions(C.spofReliance, f.spofYes)}</select></td>
          <td><textarea data-bia="${i}" data-field="spofDetails">${esc(f.spofDetails)}</textarea></td>
        </tr>`;
      });
    } else if (tab === 'sec7') {
      html += `<thead><tr><th>#</th><th>Business Function</th><th>Workaround Exists?</th><th>Critical Resources Required</th><th>Sustainable Duration</th><th>% Daily Volume</th><th>Tested / Exercised?</th><th>Key Findings / Action</th></tr></thead><tbody>`;
      fns.forEach((f, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(f.name)}</strong></td>
          <td><select data-bia="${i}" data-field="workaroundStrategy">${selectOptions(C.availabilityOptions, f.workaroundStrategy)}</select></td>
          <td><textarea data-bia="${i}" data-field="workaroundResources">${esc(f.workaroundResources)}</textarea></td>
          <td><input type="text" value="${esc(f.workaroundDuration)}" data-bia="${i}" data-field="workaroundDuration" /></td>
          <td><select data-bia="${i}" data-field="workaroundPct">${selectOptions(C.workPercentages, f.workaroundPct)}</select></td>
          <td><select data-bia="${i}" data-field="tested">${selectOptions(C.testedOptions, f.tested)}</select></td>
          <td><textarea data-bia="${i}" data-field="testFindings">${esc(f.testFindings)}</textarea></td>
        </tr>`;
      });
    }

    html += '</tbody></table></div>';
    wrap.innerHTML = html;

    wrap.querySelectorAll('[data-bia]').forEach((el) => {
      el.addEventListener('change', () => {
        const idx = Number(el.dataset.bia);
        const field = el.dataset.field;
        state.biaFunctions[idx][field] = el.value;
        saveState();
        if (tab === 'sec1' || tab === 'sec6') {
          renderBiaSection();
        }
      });
    });

    wrap.querySelectorAll('[data-del-bia]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.biaFunctions.splice(Number(btn.dataset.delBia), 1);
        saveState();
        renderBiaSection();
      });
    });
  }

  // ---------- Exports ----------
  function exportBiaCsv() {
    const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['OSHE & BCP Studio — Business Impact Analysis (BIA) Export', state.profile.companyName, DATA.INDUSTRIES[state.profile.industry].name],
      [],
      ['No.', 'Business Function', 'Description', 'Impact of Disruption', 'Fin Sev', 'Ops Sev', 'Reg Sev', 'Rep Sev', 'Earliest Overall MTPD', 'RTO', 'RPO', 'Criticality', 'System', 'Sys Workaround', 'Vendor/Contractor', 'Alt Vendor', 'Internal Dept', 'Sensitive Data', 'Normal Staff', 'Min Staff', 'SPOF', 'Workaround Resources', 'Sustainable Duration', '% Work', 'Tested Status', 'Key Action']
    ];
    state.biaFunctions.forEach((f, i) => {
      rows.push([
        i + 1, f.name, f.description, f.impactDesc, f.sevFin, f.sevOps, f.sevReg, f.sevRep,
        getMtpdLabel(getEarliestMtpdVal(f)), f.rto, f.rpo, f.criticality,
        f.system, f.sysWorkaroundDesc, f.vendor, f.altVendorDesc, f.internalDept,
        f.sensitiveData, f.normalStaff, f.minStaff, f.spofYes,
        f.workaroundResources, f.workaroundDuration, f.workaroundPct, f.tested, f.testFindings
      ]);
    });
    const csvContent = '\uFEFF' + rows.map((r) => r.map(csvEsc).join(',')).join('\n');
    downloadFile(`${slugify(state.profile.companyName)}-BIA-Workbook.csv`, csvContent, 'text/csv;charset=utf-8;');
  }

  function exportJson() {
    downloadFile(`${slugify(state.profile.companyName)}-OSHE-BCP.json`, JSON.stringify(state, null, 2), 'application/json');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function slugify(str) {
    return String(str || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function printFullPack() {
    const container = document.getElementById('printAllContainer');
    const policyHtml = document.getElementById('printablePolicy')?.outerHTML || '';
    const sopHtml = document.getElementById('pane-sop').querySelector('.sop-grid')?.outerHTML || '';
    const hirarcRows = state.hirarc.map((r, i) => {
      const rm = getRiskMeta(r.l, r.s);
      return `<tr><td>${i + 1}</td><td>${esc(r.activity)}</td><td>${esc(r.hazard)}</td><td>${esc(r.effect)}</td><td>${esc(r.controls)}</td><td>${r.l}×${r.s}=${rm.score} (${rm.label})</td><td>${esc(r.addControl)}</td><td>${esc(r.pic)}</td></tr>`;
    }).join('');
    const tlogRows = state.trainingLogs.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.staff)}</td><td>${esc(l.role)}</td><td>${esc(l.topic)}</td><td>${esc(l.date)}</td><td>${esc(l.nextDue)}</td></tr>`).join('');
    const biaRows = state.biaFunctions.map((f, i) => `<tr><td>${i + 1}</td><td><strong>${esc(f.name)}</strong></td><td>${esc(getMtpdLabel(getEarliestMtpdVal(f)))}</td><td>${esc(f.rto)}</td><td>${esc(f.system)}</td><td>${esc(f.vendor)}</td><td>${f.minStaff}/${f.normalStaff}</td><td>${esc(f.workaroundResources)}</td></tr>`).join('');

    container.innerHTML = `
      <div class="print-section">${policyHtml}</div>
      <div class="print-section"><h2>Standard Operating Procedures (SOPs)</h2>${sopHtml}</div>
      <div class="print-section">
        <h2>HIRARC Risk Assessment</h2>
        <table class="data-table"><thead><tr><th>#</th><th>Activity</th><th>Hazard</th><th>Effect</th><th>Controls</th><th>Risk</th><th>Additional Control</th><th>PIC</th></tr></thead><tbody>${hirarcRows}</tbody></table>
      </div>
      <div class="print-section">
        <h2>Training &amp; Induction Attendance Log</h2>
        <table class="data-table"><thead><tr><th>#</th><th>Staff</th><th>Role</th><th>Topic</th><th>Date</th><th>Next Refresher</th></tr></thead><tbody>${tlogRows}</tbody></table>
      </div>
      <div class="print-section">
        <h2>Business Impact Analysis (BIA) &amp; Continuity Summary</h2>
        <p><strong>Financial Tolerance:</strong> Min (1): ${esc(state.profile.tolerance[1])} | Major Max (4): ${esc(state.profile.tolerance[4])} | Catastrophic (5): ${esc(state.profile.tolerance[5])}</p>
        <table class="data-table"><thead><tr><th>#</th><th>Function</th><th>Overall MTPD</th><th>RTO</th><th>System</th><th>Vendor</th><th>Min/Normal Staff</th><th>Workaround Resources</th></tr></thead><tbody>${biaRows}</tbody></table>
      </div>
    `;
    window.print();
  }

  function renderAll() {
    applyI18n();
    syncProfileInputs();
    renderInsuranceList();
    renderHeroSummary();
    renderDiagnosticQuestions();
    renderRiskReport();
    renderOpsFailureStudy();
    renderActionPlan();
    renderLegalRadar();
    renderPolicyPane();
    renderSopPane();
    renderHirarcPane();
    renderTrainingPane();
    renderBiaSection();
  }

  // ---------- Event Wiring ----------
  document.getElementById('langEn').addEventListener('click', () => { state.lang = 'en'; saveState(); applyI18n(); });
  document.getElementById('langBm').addEventListener('click', () => { state.lang = 'bm'; saveState(); applyI18n(); });

  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  mobileBtn.addEventListener('click', () => {
    const open = mobileDrawer.hasAttribute('hidden');
    if (open) mobileDrawer.removeAttribute('hidden');
    else mobileDrawer.setAttribute('hidden', '');
    mobileBtn.setAttribute('aria-expanded', String(open));
  });
  mobileDrawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => mobileDrawer.setAttribute('hidden', '')));

  // Profile text inputs
  [
    ['companyName', 'companyName'],
    ['ssmNo', 'ssmNo'],
    ['ownerName', 'ownerName'],
    ['oshPic', 'oshPic'],
    ['companyAddress', 'address'],
    ['contractNote', 'contractNote']
  ].forEach(([domId, key]) => {
    document.getElementById(domId).addEventListener('input', (e) => {
      state.profile[key] = e.target.value;
      saveState();
      renderHeroSummary();
      renderPolicyPane();
    });
  });

  // Tolerance inputs
  for (let i = 1; i <= 5; i++) {
    document.getElementById(`tol${i}`).addEventListener('input', (e) => {
      state.profile.tolerance[i] = e.target.value;
      saveState();
      renderHeroSummary();
      if (state.activeBiaTab === 'appendix') renderBiaSection();
    });
  }

  document.getElementById('maxDowntimeSelect').addEventListener('change', (e) => {
    state.profile.maxDowntime = e.target.value;
    saveState();
    renderHeroSummary();
  });

  document.getElementById('industrySelect').addEventListener('change', (e) => {
    const newInd = e.target.value;
    state.profile.industry = newInd;
    const indData = DATA.INDUSTRIES[newInd];
    state.sops = deepClone(indData.sops);
    state.hirarc = deepClone(indData.hirarc);
    state.trainingMatrix = deepClone(indData.training);
    state.biaFunctions = deepClone(indData.biaFunctions);
    saveState();
    renderAll();
  });

  document.getElementById('customIndustryDesc').addEventListener('input', (e) => {
    state.profile.customIndustryDesc = e.target.value;
    saveState();
    renderHeroSummary();
    renderRiskReport();
    renderPolicyPane();
  });

  document.getElementById('evaluateRiskBtn').addEventListener('click', () => {
    renderRiskReport();
    renderActionPlan();
    document.getElementById('riskReportBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  document.getElementById('addCustomActionBtn').addEventListener('click', () => {
    const title = prompt('Enter follow-up action item (e.g., Renew Bomba Fire Cert / Hire Safety Officer):');
    if (!title || !title.trim()) return;
    state.customActions.push({ title: title.trim(), owner: state.profile.oshPic, priority: 'Medium' });
    saveState();
    renderActionPlan();
  });

  document.getElementById('coachingOptIn').addEventListener('change', (e) => {
    state.coaching.optIn = e.target.checked;
    document.getElementById('coachingFields').hidden = !e.target.checked;
    saveState();
  });
  document.getElementById('assistanceType').addEventListener('change', (e) => { state.coaching.assistanceType = e.target.value; saveState(); });
  document.getElementById('coachingDate').addEventListener('change', (e) => { state.coaching.date = e.target.value; saveState(); });
  document.getElementById('coachingTime').addEventListener('change', (e) => { state.coaching.time = e.target.value; saveState(); });
  document.getElementById('coachingNotes').addEventListener('input', (e) => { state.coaching.notes = e.target.value; saveState(); });

  document.getElementById('copyCoachingShareBtn').addEventListener('click', async () => {
    const text = buildCoachingReportText();
    try {
      await navigator.clipboard.writeText(text);
      document.getElementById('coachingShareFeedback').textContent = 'Risk Report & Coaching Date copied to clipboard! Paste into WhatsApp/Email to your consultant.';
    } catch {
      document.getElementById('coachingShareFeedback').textContent = 'Ready — select and copy your report from the Print/PDF pack.';
    }
  });

  document.getElementById('emailCoachingBtn').addEventListener('click', () => {
    const subject = encodeURIComponent(`OSHE & BCP Risk Report Review — ${state.profile.companyName}`);
    const body = encodeURIComponent(buildCoachingReportText());
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  });

  document.getElementById('workerScaleSelect').addEventListener('change', (e) => {
    state.profile.workerScale = e.target.value;
    saveState();
    renderHeroSummary();
    renderRiskReport();
    renderOpsFailureStudy();
    renderLegalRadar();
    renderPolicyPane();
  });

  document.getElementById('revenueTierSelect').addEventListener('change', (e) => {
    const tier = DATA.REVENUE_TIERS[e.target.value];
    state.profile.revenueTier = e.target.value;
    state.profile.tolerance = deepClone(tier.defaultThresholds);
    state.profile.maxDowntime = tier.defaultMaxDowntime;
    state.profile.contractNote = tier.contractNote;
    saveState();
    syncProfileInputs();
    renderHeroSummary();
    if (state.activeBiaTab === 'appendix') renderBiaSection();
  });

  document.getElementById('resetToleranceBtn').addEventListener('click', () => {
    const tier = DATA.REVENUE_TIERS[state.profile.revenueTier];
    state.profile.tolerance = deepClone(tier.defaultThresholds);
    state.profile.maxDowntime = tier.defaultMaxDowntime;
    saveState();
    syncProfileInputs();
    renderHeroSummary();
    if (state.activeBiaTab === 'appendix') renderBiaSection();
  });

  // OSHE Doc Tabs
  document.querySelectorAll('[data-doc-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeDocTab = btn.dataset.docTab;
      document.querySelectorAll('[data-doc-tab]').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn);
      });
      document.querySelectorAll('.doc-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${state.activeDocTab}`));
      saveState();
    });
  });

  // BIA Tabs
  document.querySelectorAll('[data-bia-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeBiaTab = btn.dataset.biaTab;
      document.querySelectorAll('[data-bia-tab]').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn);
      });
      saveState();
      renderBiaSection();
    });
  });

  document.getElementById('addBiaFunctionBtn').addEventListener('click', () => {
    state.biaFunctions.push({
      name: 'New Core Business Function',
      description: 'Describe purpose and end-user output',
      impactDesc: 'Describe affected customers, revenue or compliance',
      sevFin: 3, sevOps: 3, sevReg: 2, sevRep: 3,
      mtpdFin: 3, mtpdOps: 3, mtpdReg: 5, mtpdRep: 3,
      rto: '> 4 hours - ≤ 24 hours', rpo: '> 1 hour - ≤ 4 hours',
      regObligation: 'No', regDetails: 'N/A',
      impactOther: 'No', impactOtherDetails: 'N/A',
      criticality: 'Critical Business Function (CBF)',
      system: 'Software / Tool', systemDesc: 'Key activities performed',
      sysWorkaroundAvail: 'Yes', sysWorkaroundDesc: 'Manual / offline backup process',
      vendor: 'Key Supplier / Contractor', vendorService: 'Product / service provided',
      vendorSla: 'No', altVendorAvail: 'Yes', altVendorDesc: 'Backup supplier details',
      internalDept: 'Operations', internalInput: 'Input provided',
      transferMethod: 'Email', transferFreq: 'Daily', inputVol: 'Low - A small number of files / records',
      sensitiveData: 'Customer / staff records', regBody: 'JPDP (PDPA 2010)', picData: state.profile.oshPic,
      auditDone: 'No', auditDate: 'N/A', downtimeNotif: 'No', notifTimeframe: 'N/A', penalties: 'No', penaltyDetails: 'N/A',
      normalStaff: 3, minStaff: 1, spofYes: 'No - Processes are well-documented and/or can be performed by other trained personnel',
      spofDetails: 'Cross-trained backup staff',
      workaroundStrategy: 'Yes', workaroundResources: 'Offline checklist, mobile hotspot',
      workaroundDuration: '48 hours', workaroundPct: '> 50% - ≤ 75%',
      tested: 'No - Not yet tested', testType: 'N/A', partialScope: 'N/A', testDate: 'N/A',
      testFindings: 'Schedule tabletop walkthrough.'
    });
    saveState();
    renderBiaSection();
  });

  // ---------- BIA Guided Assessment Wizard (7 Steps) ----------
  let wizStep = 1;
  let wizEditIdx = -1;
  let wizDraft = null;

  function createBlankBiaFunction() {
    return {
      name: '',
      description: '',
      impactDesc: '',
      sevFin: 3, sevOps: 4, sevReg: 2, sevRep: 3,
      mtpdFin: 3, mtpdOps: 2, mtpdReg: 5, mtpdRep: 3,
      rto: '> 4 hours - ≤ 24 hours', rpo: '≤ 1 hour',
      regObligation: 'No', regDetails: 'N/A',
      impactOther: 'No', impactOtherDetails: 'N/A',
      criticality: 'Critical Business Function (CBF)',
      system: '', systemDesc: '',
      sysWorkaroundAvail: 'Yes', sysWorkaroundDesc: '',
      vendor: '', vendorService: '',
      vendorSla: 'No', altVendorAvail: 'Yes', altVendorDesc: '',
      internalDept: '', internalInput: '',
      transferMethod: 'Shared drive / folder / cloud platform', transferFreq: 'Daily', inputVol: 'Medium - Several files or hundreds of records',
      sensitiveData: '', regBody: 'JPDP (PDPA 2010)', picData: state.profile.oshPic,
      auditDone: 'No', auditDate: 'N/A', downtimeNotif: 'No', notifTimeframe: 'N/A', penalties: 'No', penaltyDetails: 'N/A',
      normalStaff: 4, minStaff: 2, spofYes: 'No - Processes are well-documented and/or can be performed by other trained personnel',
      spofDetails: '',
      workaroundStrategy: 'Yes', workaroundResources: '',
      workaroundDuration: '48 hours', workaroundPct: '> 50% - ≤ 75%',
      tested: 'No - Not yet tested', testType: 'N/A', partialScope: 'N/A', testDate: 'N/A',
      testFindings: ''
    };
  }

  function openBiaWizard(editIdx = -1) {
    wizStep = 1;
    wizEditIdx = editIdx;
    wizDraft = editIdx >= 0 ? deepClone(state.biaFunctions[editIdx]) : createBlankBiaFunction();
    document.getElementById('biaWizardModal').hidden = false;
    renderWizardStep();
  }

  function closeBiaWizard() {
    document.getElementById('biaWizardModal').hidden = true;
  }

  function readWizardFields() {
    document.querySelectorAll('[data-wiz]').forEach((el) => {
      const f = el.dataset.wiz;
      wizDraft[f] = el.type === 'number' || f.startsWith('sev') || f.startsWith('mtpd') ? Number(el.value) : el.value;
    });
  }

  function renderWizardStep() {
    const C = DATA.BIA_CHOICES;
    const d = wizDraft;
    document.getElementById('wizStepTag').textContent = `Step ${wizStep} of 7`;
    document.getElementById('wizProgressBar').style.width = `${Math.round((wizStep / 7) * 100)}%`;
    document.getElementById('wizPrevBtn').disabled = wizStep === 1;
    document.getElementById('wizNextBtn').textContent = wizStep === 7 ? 'Save Business Function ✓' : 'Next Step →';

    const body = document.getElementById('wizBody');
    if (wizStep === 1) {
      body.innerHTML = `
        <h4>1. Identify Business Function &amp; Criticality</h4>
        <label class="field"><span>Business Function Name</span><input type="text" data-wiz="name" value="${esc(d.name)}" placeholder="e.g. Daily Kitchen Production / Counter Sales / Field Dispatch" /></label>
        <label class="field"><span>Description (Purpose &amp; Key Activities)</span><textarea data-wiz="description" rows="2" placeholder="What does this function do and who receives its output?">${esc(d.description)}</textarea></label>
        <label class="field"><span>Impact of Disruption</span><textarea data-wiz="impactDesc" rows="2" placeholder="What happens to customers, revenue, or staff if this stops?">${esc(d.impactDesc)}</textarea></label>
        <div class="form-grid-2">
          <label class="field"><span>Financial Severity (1-5)</span><select data-wiz="sevFin">${selectOptions(C.impactRatings, d.sevFin)}</select></label>
          <label class="field"><span>Operational Severity (1-5)</span><select data-wiz="sevOps">${selectOptions(C.impactRatings, d.sevOps)}</select></label>
          <label class="field"><span>Financial MTPD</span><select data-wiz="mtpdFin">${selectOptions(C.mtpdOptions, d.mtpdFin)}</select></label>
          <label class="field"><span>Operational MTPD</span><select data-wiz="mtpdOps">${selectOptions(C.mtpdOptions, d.mtpdOps)}</select></label>
          <label class="field"><span>Recovery Time Objective (RTO)</span><select data-wiz="rto">${selectOptions(C.rtoOptions, d.rto)}</select></label>
          <label class="field"><span>Criticality</span><select data-wiz="criticality">${selectOptions(C.criticalityOptions, d.criticality)}</select></label>
        </div>
      `;
    } else if (wizStep === 2) {
      body.innerHTML = `
        <h4>2. System / Software Dependencies</h4>
        <label class="field"><span>Primary System / Software Used</span><input type="text" data-wiz="system" value="${esc(d.system)}" placeholder="e.g. Cloud POS, SQL Accounting, WhatsApp Business, Booking App" /></label>
        <label class="field"><span>Key Tasks Performed in System</span><textarea data-wiz="systemDesc" rows="2">${esc(d.systemDesc)}</textarea></label>
        <label class="field"><span>Is a Manual / Offline Workaround Available?</span><select data-wiz="sysWorkaroundAvail">${selectOptions(C.availabilityOptions, d.sysWorkaroundAvail)}</select></label>
        <label class="field"><span>Describe the System Workaround</span><textarea data-wiz="sysWorkaroundDesc" rows="2" placeholder="e.g. Paper order chits + static DuitNow QR + 5G mobile hotspot">${esc(d.sysWorkaroundDesc)}</textarea></label>
      `;
    } else if (wizStep === 3) {
      body.innerHTML = `
        <h4>3. Vendor &amp; Contractor Dependencies</h4>
        <label class="field"><span>Key Vendor / Contractor / Utility</span><input type="text" data-wiz="vendor" value="${esc(d.vendor)}" placeholder="e.g. LPG Supplier, Internet ISP, Low-Loader Subcontractor" /></label>
        <label class="field"><span>Product or Service Provided</span><textarea data-wiz="vendorService" rows="2">${esc(d.vendorService)}</textarea></label>
        <div class="form-grid-2">
          <label class="field"><span>Formal SLA / Uptime Guarantee?</span><select data-wiz="vendorSla">${selectOptions(C.availabilityOptions, d.vendorSla)}</select></label>
          <label class="field"><span>Backup / Alternative Vendor Available?</span><select data-wiz="altVendorAvail">${selectOptions(C.availabilityOptions, d.altVendorAvail)}</select></label>
        </div>
        <label class="field"><span>Alternative Vendor / Backup Arrangement Details</span><textarea data-wiz="altVendorDesc" rows="2" placeholder="Name your backup supplier or secondary arrangement">${esc(d.altVendorDesc)}</textarea></label>
      `;
    } else if (wizStep === 4) {
      body.innerHTML = `
        <h4>4. Internal Upstream Dependencies</h4>
        <label class="field"><span>Internal Department / Unit Providing Input</span><input type="text" data-wiz="internalDept" value="${esc(d.internalDept)}" placeholder="e.g. Purchasing, Warehouse, Finance, Sales" /></label>
        <label class="field"><span>Input Provided (Approvals, Stock, Data)</span><textarea data-wiz="internalInput" rows="2">${esc(d.internalInput)}</textarea></label>
        <div class="form-grid-3">
          <label class="field"><span>Transfer Method</span><select data-wiz="transferMethod">${selectOptions(C.transferMethods, d.transferMethod)}</select></label>
          <label class="field"><span>Frequency</span><select data-wiz="transferFreq">${selectOptions(C.transferFrequencies, d.transferFreq)}</select></label>
          <label class="field"><span>Volume</span><select data-wiz="inputVol">${selectOptions(C.inputVolumes, d.inputVol)}</select></label>
        </div>
      `;
    } else if (wizStep === 5) {
      body.innerHTML = `
        <h4>5. Sensitive Data &amp; Regulatory Obligations</h4>
        <label class="field"><span>Sensitive Data Handled</span><textarea data-wiz="sensitiveData" rows="2" placeholder="e.g. Customer IC/phone, payment logs, staff payroll, contracts">${esc(d.sensitiveData)}</textarea></label>
        <div class="form-grid-2">
          <label class="field"><span>Regulatory Body</span><input type="text" data-wiz="regBody" value="${esc(d.regBody)}" placeholder="e.g. JPDP (PDPA 2010), DOSH, KKM" /></label>
          <label class="field"><span>PIC for Compliance</span><input type="text" data-wiz="picData" value="${esc(d.picData)}" /></label>
          <label class="field"><span>Mandatory Downtime Notification?</span><select data-wiz="downtimeNotif">${selectOptions(C.availabilityOptions, d.downtimeNotif)}</select></label>
          <label class="field"><span>Notification Timeframe</span><input type="text" data-wiz="notifTimeframe" value="${esc(d.notifTimeframe)}" placeholder="e.g. Within 72 hours / N/A" /></label>
        </div>
      `;
    } else if (wizStep === 6) {
      body.innerHTML = `
        <h4>6. Staffing &amp; Single Points of Failure (SPOF)</h4>
        <div class="form-grid-2">
          <label class="field"><span>Normal Staffing Level</span><input type="number" min="1" data-wiz="normalStaff" value="${esc(d.normalStaff)}" /></label>
          <label class="field"><span>Minimum Staffing to Operate</span><input type="number" min="1" data-wiz="minStaff" value="${esc(d.minStaff)}" /></label>
        </div>
        <label class="field"><span>Reliance on Key Individual(s) (SPOF)?</span><select data-wiz="spofYes">${selectOptions(C.spofReliance, d.spofYes)}</select></label>
        <label class="field"><span>Key Individual Details &amp; Cross-Training Plan</span><textarea data-wiz="spofDetails" rows="2" placeholder="Who is the key person and how can another staff member cover them?">${esc(d.spofDetails)}</textarea></label>
      `;
    } else if (wizStep === 7) {
      body.innerHTML = `
        <h4>7. Continuity Workaround Strategy &amp; Testing</h4>
        <label class="field"><span>Workaround Strategy Exists if Systems/Premise Down?</span><select data-wiz="workaroundStrategy">${selectOptions(C.availabilityOptions, d.workaroundStrategy)}</select></label>
        <label class="field"><span>Critical Resources Required for Workaround</span><textarea data-wiz="workaroundResources" rows="2" placeholder="e.g. Portable genset, 5G hotspot, manual DO book, cross-hire partner">${esc(d.workaroundResources)}</textarea></label>
        <div class="form-grid-3">
          <label class="field"><span>Sustainable Duration</span><input type="text" data-wiz="workaroundDuration" value="${esc(d.workaroundDuration)}" /></label>
          <label class="field"><span>% Normal Volume</span><select data-wiz="workaroundPct">${selectOptions(C.workPercentages, d.workaroundPct)}</select></label>
          <label class="field"><span>Tested / Exercised?</span><select data-wiz="tested">${selectOptions(C.testedOptions, d.tested)}</select></label>
        </div>
        <label class="field"><span>Key Findings / Improvement Action</span><textarea data-wiz="testFindings" rows="2">${esc(d.testFindings)}</textarea></label>
      `;
    }
  }

  document.getElementById('startBiaWizardBtn1').addEventListener('click', () => openBiaWizard(-1));
  document.getElementById('startBiaWizardBtn2').addEventListener('click', () => openBiaWizard(-1));
  document.getElementById('closeBiaWizardBtn').addEventListener('click', closeBiaWizard);

  document.getElementById('wizPrevBtn').addEventListener('click', () => {
    readWizardFields();
    if (wizStep > 1) { wizStep--; renderWizardStep(); }
  });

  document.getElementById('wizNextBtn').addEventListener('click', () => {
    readWizardFields();
    if (wizStep < 7) {
      wizStep++;
      renderWizardStep();
    } else {
      if (!wizDraft.name.trim()) wizDraft.name = 'Custom Business Function';
      if (wizEditIdx >= 0) state.biaFunctions[wizEditIdx] = wizDraft;
      else state.biaFunctions.push(wizDraft);
      saveState();
      renderBiaSection();
      closeBiaWizard();
      document.getElementById('bcp-bia').scrollIntoView({ behavior: 'smooth' });
    }
  });

  document.getElementById('exportBiaCsvBtn').addEventListener('click', exportBiaCsv);
  document.getElementById('exportBiaCsvBtn2').addEventListener('click', exportBiaCsv);
  document.getElementById('exportJsonBtn').addEventListener('click', exportJson);
  document.getElementById('quickPrintBtn').addEventListener('click', printFullPack);
  document.getElementById('printFullPackBtn').addEventListener('click', printFullPack);
  document.getElementById('resetAllBtn').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    state = getDefaultState();
    saveState();
    renderAll();
  });

  // ---------- Auto-Hidden Side Rail Navigation ----------
  const sideRail = document.getElementById('sideRail');
  const sideRailTab = document.getElementById('sideRailTab');
  const sideRailPinBtn = document.getElementById('sideRailPinBtn');

  sideRailTab.addEventListener('click', () => {
    const isOpen = sideRail.classList.toggle('open');
    sideRailTab.setAttribute('aria-expanded', String(isOpen));
  });

  sideRailPinBtn.addEventListener('click', () => {
    const pinned = sideRail.classList.toggle('pinned');
    sideRailPinBtn.textContent = pinned ? 'Unpin' : 'Pin';
  });

  document.querySelectorAll('[data-side-jump]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = link.dataset.sideTab;
      if (tab) {
        const tabBtn = document.querySelector(`[data-doc-tab="${tab}"]`);
        if (tabBtn) tabBtn.click();
      }
      document.querySelector(link.dataset.sideJump)?.scrollIntoView({ behavior: 'smooth' });
      sideRail.classList.remove('open');
      sideRailTab.setAttribute('aria-expanded', 'false');
    });
  });

  document.getElementById('sideStartBiaBtn').addEventListener('click', () => {
    sideRail.classList.remove('open');
    sideRailTab.setAttribute('aria-expanded', 'false');
    openBiaWizard(-1);
  });

  renderAll();
})();
