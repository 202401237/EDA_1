"""Jupyter-only input form for the packaged CMS model."""
from datetime import date
from html import escape
import ipywidgets as w

LABELS={'issuer_id':'Issuer ID','plan_type':'Plan type','metal_level':'Metal level','hsa_eligible':'HSA eligible',
        'national_network':'National network','design_type':'Design type','out_of_service_area':'Out-of-area cover',
        'integrated_deductible':'Integrated deductible','deductible_usd':'Deductible (USD)',
        'medical_deductible_usd':'Medical deductible (USD)','drug_deductible_usd':'Drug deductible (USD)',
        'moop_usd':'MOOP (USD)','actuarial_value':'Actuarial value'}
ORDER=['plan_type','metal_level','issuer_id','hsa_eligible','national_network','design_type','out_of_service_area',
       'integrated_deductible','deductible_usd','medical_deductible_usd','drug_deductible_usd','moop_usd','actuarial_value']


def format_prediction(r):
    if r['support_status']=='unsupported':
        return '<p style="color:#7d3019"><strong>Unsupported profile.</strong> '+escape(r['warning'] or '')+'</p>'
    monthly=f"${r['monthly_premium']:,.2f}"
    annual=f"${r['annualized_premium']:,.2f}"
    interval=r['interval_monthly_usd']
    message=f"<strong>Monthly:</strong> {monthly} USD · <strong>Annualized:</strong> {annual} USD"
    if interval:
        message+=f"<br><strong>Monthly interval:</strong> ${interval[0]:,.2f}–${interval[1]:,.2f} USD"
    return ('<p>'+message+'<br><strong>Method:</strong> '+escape(r['prediction_method'])+
            (' ('+escape(r['model'])+')' if r['model'] else '')+' · Supported<br>'+escape(r['warning'] or '')+'</p>')


def make_form(service, preset=None):
    preset=preset or {}
    style={'description_width':'140px'}
    model=w.Dropdown(options=[('Reduced model','reduced'),('Full model','full')],description='Model',style=style)
    state=w.Dropdown(description='State',style=style)
    area=w.Dropdown(description='Rating area',style=style)
    pp=preset.get('age',40)
    initial_age=14 if pp=='0-14' else 64 if pp=='64 and over' else int(pp)
    age=w.IntSlider(value=initial_age,min=0,max=120,description='Age',continuous_update=False,style=style)
    day=w.DatePicker(value=date.fromisoformat(preset.get('effective_date','2026-01-01')),description='Effective date',style=style)
    tobacco=w.Dropdown(description='Tobacco status',style=style)
    extras={}
    for k in ORDER:
        extras[k]=w.Dropdown(description=LABELS[k],style=style,layout=w.Layout(width='min(440px, 98%)'))
    info=w.HTML()
    result=w.HTML()
    button=w.Button(description='Predict Premium',button_style='primary',icon='check')
    reset=w.Button(description='Reset',icon='undo')
    details=w.VBox()
    geography=w.HBox([state,area],layout=w.Layout(flex_flow='row wrap'))
    box=w.VBox([w.HTML('<h3>2026 Marketplace premium estimate</h3>'),model,geography,age,day,tobacco,details,
                info,w.HBox([button,reset]),result])
    busy=False
    cats={v:k for k,v in service.fields.items()}
    unset=object()

    def options(control, choices, preferred=unset):
        current=control.value
        choices=list(choices)
        values=[value for _,value in choices]
        control.options=choices
        if preferred in values:
            control.value=preferred
        elif current in values:
            control.value=current
        else:
            control.value=values[0] if values else None

    def set_values(use_preset=False):
        nonlocal busy
        if busy: return
        busy=True
        try:
            preferred=preset if use_preset else {}
            name=model.value
            need=service.required(name)
            states=sorted({x.split(' | ',1)[0] for x in service.metadata['models'][name]['trained_areas']})
            options(state,[(x,x) for x in states],preferred.get('state_code',unset))
            ar=service.area_options(state.value,name)
            options(area,[(x,x) for x in ar],preferred.get('rating_area',unset))
            profiles=service.observed_options(name,state.value,area.value,age.value,day.value) if day.value and area.value else service.profile.iloc[:0]
            statuses=sorted(profiles.TobaccoStatus.unique())
            tobacco_labels={'user':'Tobacco user','non_user':'Non-tobacco user','no_preference':'No separate tobacco rate'}
            options(tobacco,[(tobacco_labels[x],x) for x in statuses],preferred.get('tobacco_status',unset))
            profiles=profiles.loc[profiles.TobaccoStatus.eq(tobacco.value)]
            details.children=tuple(extras[k] for k in ORDER if k in need)
            for k in ORDER:
                if k not in need: continue
                c=cats[k]
                vs=profiles[c].dropna().unique().tolist()
                vs=sorted(vs)
                none_allowed=bool(profiles[c].isna().any())
                numeric=k.endswith('_usd') or k=='actuarial_value'
                if numeric:
                    vs=[float(x) for x in vs]
                    labels=[(f'{x:,.2f}' if k.endswith('_usd') else f'{x:.6f}',x) for x in vs]
                else:
                    labels=[(str(x),str(x)) for x in vs]
                if none_allowed:
                    labels.append(('Not applicable / recorded blank',None))
                options(extras[k],labels,preferred.get(k,unset))
                extras[k].disabled=len(labels)<=1
                a=extras[k].value
                profiles=profiles.loc[profiles[c].isna() if a is None else profiles[c].eq(a)]
            button.disabled=profiles.empty
            info.value='<p>Choose a published 2026 profile. Fields cascade from the available plans.</p>' if not profiles.empty else '<p style="color:#7d3019">No published profile matches these age, date and geography values.</p>'
            result.value=''
        finally:
            busy=False

    def collect():
        inp={'age':age.value,'state_code':state.value,'rating_area':area.value,'effective_date':day.value.isoformat() if day.value else '',
             'tobacco_status':tobacco.value}
        inp.update({k:extras[k].value for k in ORDER if k in service.required(model.value)})
        return inp

    def run(_):
        result.value=format_prediction(service.predict(collect(),model.value))

    def reset_values(_):
        nonlocal busy
        busy=True
        try:
            model.value='reduced'; age.value=initial_age; day.value=date.fromisoformat(preset.get('effective_date','2026-01-01'))
        finally:
            busy=False
        set_values(True)

    for control in [model,state,area,age,day,tobacco,*extras.values()]:
        control.observe(lambda change:set_values(),names='value')
    button.on_click(run)
    reset.on_click(reset_values)
    set_values(True)
    controls={'model':model,'state':state,'area':area,'age':age,'date':day,'tobacco':tobacco,'predict':button,
              'reset':reset,'result':result,'collect':collect,'plan_fields':extras}
    return box,controls
