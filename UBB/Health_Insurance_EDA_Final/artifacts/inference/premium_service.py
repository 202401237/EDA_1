"""Standalone prediction for validated CMS 2026 profiles."""
from datetime import date
from pathlib import Path
import json
import re
import joblib
import numpy as np
import pandas as pd

BASE = ['age','tobacco_status','state_code','rating_area','effective_date']
STATUS = 'TobaccoStatus'
GEO = ['StateCode','RatingAreaId']
PERIOD = ['AvailableFrom','AvailableThrough']
NUMERIC = {'DeductibleUSD','MedicalDeductibleUSD','DrugDeductibleUSD','MOOPUSD','ActuarialValue'}
STATES = {'user','non_user','no_preference'}


def age_label(age):
    value=str(age).strip()
    if value in {'0-14','64 and over'}:
        return value
    if not value.isdigit() or not 0<=int(value)<=120:
        raise ValueError('Enter age 0–120 or a published CMS age band.')
    number=int(value)
    return '0-14' if number<=14 else ('64 and over' if number>=64 else str(number))


def response(method, model=None, monthly=None, q=None, warning=None):
    return {
        'prediction_method':method, 'model':model,'support_status':'supported' if monthly is not None else 'unsupported',
        'monthly_premium':round(float(monthly),2) if monthly is not None else None,
        'annualized_premium':round(float(monthly)*12,2) if monthly is not None else None,
        'interval_monthly_usd':[round(max(0,float(monthly)-q),2),round(float(monthly)+q,2)] if q is not None else None,
        'currency':'USD','plan_year':2026,'warning':warning,
    }


def make_features(row, factors):
    age=row['Age']
    f=float(factors[age])
    p=dict(row)
    p.update(AgeOrder=float({'0-14':'14','64 and over':'64'}.get(age,age)),FederalFactor=f,
        AgeBand={'0-14':'0-14','64 and over':'64+'}.get(age,'15-63'),
        StateArea=row['StateCode']+' | '+row['RatingAreaId'],AgeByTobacco=f*(row[STATUS]=='user'))
    for k in NUMERIC:
        missing=pd.isna(row.get(k,np.nan))
        p[f'{k}_missing']=float(missing)
        p[k]=np.nan if missing else float(row[k])
    design=row.get('MedicalDrugDeductiblesIntegrated')
    p['CombinedApplicable']=float(design=='Yes')
    p['SeparateApplicable']=float(design=='No')
    return pd.DataFrame([p])


def evaluate_model(bundle, frame):
    cats,nums=bundle['categorical'],bundle['numeric']
    if bundle['kind'] in {'cat','onehot'}:
        x=frame[cats+nums].copy()
        for col in cats:
            x[col]=x[col].astype('string').fillna('__missing__').astype(str)
    else:
        c=np.column_stack([frame[k].map(bundle['mapping'][k]).fillna(0).to_numpy(np.int32) for k in cats])
        x=np.column_stack([c,frame[nums].to_numpy(np.float32)]).astype(np.float32)
    if bundle['kind']=='cat':
        p=bundle['model'].predict(x,thread_count=3)
    elif bundle.get('estimator')=='LightGBM':
        p=bundle['model'].booster_.predict(x,num_threads=3)
    else:
        p=bundle['model'].predict(x)
    if bundle['mode']=='factor':
        p=p*frame.FederalFactor.to_numpy()
    elif bundle['mode']=='log':
        p=np.expm1(p)
    return np.maximum(p,.01)


class PremiumService:
    def __init__(self, artifact_dir=None):
        artifacts=Path(artifact_dir) if artifact_dir else Path(__file__).resolve().parents[1]
        self.inference=artifacts/'inference'
        self.metadata=json.loads((self.inference/'metadata.json').read_text(encoding='utf-8'))
        self.fields=self.metadata['field_map']
        self.models={name:joblib.load(artifacts/f'{name}_model'/'model.joblib') for name in ('full','reduced')}
        self.profile=pd.read_parquet(self.inference/'profile_availability.parquet')
        self.locations=self.profile.groupby(GEO,sort=True,observed=True).indices
        self.lookup=None

    def required(self, model):
        return list(self.metadata['models'][model]['required'])

    def area_options(self,state,model):
        areas=self.metadata['models'][model]['trained_areas']
        return [a.split(' | ',1)[1] for a in areas if a.startswith(state+' | ')]

    def observed_options(self,model,state,area,age,eff,status=None):
        age=age_label(age)
        d=pd.Timestamp(eff)
        ids=self.locations.get((state,area),[])
        p=self.profile.iloc[ids]
        bit=np.uint64(1)<<np.uint64(self.metadata['age_bits'][age])
        p=p.loc[(p.AgeMask.to_numpy(np.uint64)&bit)!=0]
        p=p.loc[p.AvailableFrom.le(d)&p.AvailableThrough.ge(d)]
        if status is not None:
            p=p.loc[p[STATUS].eq(status)]
        maps=self.metadata['models'][model]['train_categories']
        for c,allowed in maps.items():
            if c in p:
                p=p.loc[p[c].astype('string').fillna('__missing__').isin(allowed)]
        return p

    def _base(self,row):
        age=age_label(row['age'])
        state=str(row['state_code']).strip().upper()
        area=str(row['rating_area']).strip()
        status=str(row['tobacco_status']).strip().lower()
        day=date.fromisoformat(str(row['effective_date']))
        if day.year!=2026:
            raise ValueError('The models and rate catalogue cover plan year 2026.')
        if not re.fullmatch('[A-Z]{2}',state) or not re.fullmatch(r'Rating Area [1-9][0-9]{0,2}',area) or status not in STATES:
            raise ValueError('Use a published state, rating area and tobacco status.')
        return age,state,area,status,day

    def _exact(self,row):
        age,state,area,status,day=self._base(row)
        plan=str(row['plan_id']).strip().upper()
        if not re.fullmatch(r'\d{5}[A-Z]{2}\d{7}',plan) or plan[5:7]!=state:
            raise ValueError('Invalid plan identifier or plan/state mismatch.')
        if set(row)-set(BASE+['plan_id']):
            raise ValueError('Exact lookup accepts the plan ID and the five base inputs.')
        if self.lookup is None:
            self.lookup=pd.read_parquet(self.inference/'exact_rates.parquet')
        f=self.lookup
        d=pd.Timestamp(day)
        ok=(f.PlanId.eq(plan)&f.StateCode.eq(state)&f.RatingAreaId.eq(area)&f.Age.eq(age)
            &f.AvailableFrom.le(d)&f.AvailableThrough.ge(d))
        status_ok=f[STATUS].eq(status)
        if status in {'user','non_user'}:
            status_ok |= f[STATUS].eq('no_preference')
        v=f.loc[ok&status_ok,'MonthlyUSD'].unique()
        if len(v)!=1:
            raise ValueError('No unique published individual medical rate for these inputs.')
        return response('exact_published_rate',monthly=v[0],
            warning='CMS catalogue rate. Annualized premium assumes the monthly amount remains constant.')

    def predict(self, user_input, model='reduced'):
        try:
            if not isinstance(user_input,dict):
                raise ValueError('Provide a dictionary of input fields.')
            if model=='lookup':
                return self._exact(user_input)
            if model not in self.models:
                raise ValueError('Choose full, reduced, or lookup.')
            required=self.required(model)
            unexpected=set(user_input)-set(required)
            if unexpected: raise ValueError('Unrecognized fields: '+', '.join(sorted(unexpected)))
            age,state,area,status,day=self._base(user_input)
            if area not in self.area_options(state,model):
                raise ValueError('This state and rating area are outside the fitted model geography.')
            p=self.observed_options(model,state,area,age,day,status)
            row=dict(Age=age, StateCode=state, RatingAreaId=area, TobaccoStatus=status)
            integrated=str(user_input.get('integrated_deductible','')).lower()
            auto_none=set()
            if integrated=='yes': auto_none={'medical_deductible_usd','drug_deductible_usd'}
            if integrated=='no': auto_none={'deductible_usd'}
            for c,k in self.fields.items():
                if k not in required: continue
                if k not in user_input and k not in auto_none:
                    raise ValueError('Missing input field: '+k)
                value=user_input.get(k)
                if k in auto_none and value is not None:
                    raise ValueError(k+' is structurally inapplicable for this deductible design.')
                if c in NUMERIC:
                    if value is not None:
                        value=float(value)
                        if not np.isfinite(value) or value<0 or (c=='ActuarialValue' and value>1):
                            raise ValueError('Invalid numeric value for '+k)
                    ok=p[c].isna() if value is None else np.isclose(p[c].to_numpy(float),value,rtol=0,atol=.000001)
                else:
                    if value is None:
                        raise ValueError('Select a category for '+k)
                    value=str(value).strip()
                    ok=p[c].eq(value)
                p=p.loc[ok]
                row[c]=np.nan if value is None else value
            if p.empty:
                raise ValueError('No matching CMS profile in this area and effective period for the selected inputs.')
            model_input=make_features(row,self.metadata['age_factors'])
            pred=evaluate_model(self.models[model],model_input)[0]
            return response('ml_estimate',model,pred,self.metadata['models'][model]['half_width'],
                'Estimate for a published 2026 profile. Interval coverage varies by plan. Annualization assumes a constant rate.')
        except (KeyError,ValueError,TypeError,OverflowError) as exc:
            return response('unsupported',model,warning=f'Input validation: {exc}')
