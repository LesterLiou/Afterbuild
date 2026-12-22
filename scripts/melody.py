"""Small local next-note network over original scale-degree exercises.

Each bar has eight slots. 0 means rest. Learn a conditional distribution
from the previous two slots and metrical position, then sample new phrases.
"""
import numpy as np

PHRASES = [
 '10305030','13503020','10320503','50302010','13560530','50351320',
 '30103560','10302030','10560320','30506050','50560310','12350320',
 '10305065','60503020','50103532','30302010','10503050','13503010',
 '50302030','30506530','10302050','10305020','60302010','10650320'
]
def features(a,b,k):
    x=np.zeros(22)
    x[a]=x[7+b]=x[14+k]=1
    return x

def train():
    rng=np.random.default_rng(173)
    rows=[];labels=[]
    for phrase in PHRASES:
        y=[0,0]+list(map(int,phrase))
        for k in range(8):
            rows.append(features(y[k],y[k+1],k))
            labels.append(y[k+2])
    x=np.stack(rows);target=np.eye(7)[labels]
    w=rng.normal(0,.24,(22,24));v=rng.normal(0,.22,(24,7))
    for _ in range(260):
        h=np.tanh(x@w)
        y=np.exp(h@v);y/=y.sum(axis=1,keepdims=True)
        grad=(y-target)/len(x)
        dw=x.T@((grad@v.T)*(1-h*h))
        v-=.62*h.T@grad
        w-=.62*dw
    return w,v

def generate(f):
    w,v=train()
    rng=np.random.default_rng(f.get('seed',37))
    notes=[];hist=[0,0];motif=[]
    tonic=f.get('tonic',29)+36
    major=f.get('musicStyle',f['style'])=='startup'
    scale=[0,0,2,4 if major else 3,5,7,9 if major else 8]
    for step in range(int(np.ceil(f['beats']*2))):
        beat=step/2;k=step%8
        logits=np.tanh(features(*hist[-2:],k)@w)@v
        prob=np.exp(logits/.9);prob/=prob.sum()
        degree=int(rng.choice(7,p=prob))
        if step<8:motif.append(degree)
        elif step%32<8:degree=motif[k]
        if step==0 or 0<f['beats']-beat<=1 and not k%2:degree=1
        if f['beats']-beat<1:degree=0
        hist.append(degree)
        if degree:notes.append({'beat':beat,'midi':tonic+scale[degree]})
    return notes
