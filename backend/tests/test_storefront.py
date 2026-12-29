"""Storefront contracts: server-owned quantity, merchandising and shipping rules."""
from test_uyaras import setup, post, quote
from sqlalchemy import select
from sqlalchemy.orm import Session
from concurrent.futures import ThreadPoolExecutor
from uyaras.models import Inventory, Product, Variant, Media, DeliveryRule


def test_cart_add_set_stock_and_concurrent_increment(setup):
    engine, client = setup
    c=client()
    p=c.get('/api/v1/products').json()['items'][0];sku=p['variants'][0]['sku']
    assert post(c,'/cart/items',{'sku':sku,'quantity':2})['lines'][0]['quantity']==2
    assert post(c,'/cart/items',{'sku':sku,'quantity':1})['lines'][0]['quantity']==3
    assert c.patch('/api/v1/cart/items/'+sku,json={'quantity':1}).json()['lines'][0]['quantity']==1
    post(c,'/cart/items',{'sku':sku,'quantity':0},422)
    post(c,'/cart/items',{'sku':sku,'quantity':20},409)
    with ThreadPoolExecutor(2) as pool:
        responses=list(pool.map(lambda _:c.post('/api/v1/cart/items',json={'sku':sku,'quantity':1}),range(2)))
    assert all(r.status_code==200 for r in responses)
    assert c.get('/api/v1/cart').json()['lines'][0]['quantity']==3
    with Session(engine) as db,db.begin():db.get(Product,p['id']).status='archived'
    assert c.patch('/api/v1/cart/items/'+sku,json={'quantity':0}).json()['lines']==[]


def test_recent_batch_hides_unpublished_and_is_bounded(setup):
    engine,client=setup;c=client();products=c.get('/api/v1/products').json()['items']
    with Session(engine) as db,db.begin():db.get(Product,products[0]['id']).status='archived'
    response=c.get('/api/v1/products',params={'slugs':','.join(p['slug'] for p in products[:2]),'page_size':8})
    assert response.status_code==200 and [p['id'] for p in response.json()['items']]==[products[1]['id']]
    assert c.get('/api/v1/products',params={'slugs':','.join('p'+str(i) for i in range(9))}).status_code==422
    assert c.get('/api/v1/products?slugs=').status_code==422


def test_nullable_media_colour_and_measurement_contract(setup):
    _,client=setup;c=client('owner@example.test',True)
    p=c.get('/api/v1/products').json()['items'][0]
    assert all(im['colour'] is None for im in p['images'])
    media=p['images'][0];colour=p['variants'][0]['colour']
    assert c.patch('/api/v1/admin/media/'+media['id'],json={'alt':'Fabric close-up','position':0,'colour':'Typo'}).status_code==422
    assert c.patch('/api/v1/admin/media/'+media['id'],json={'alt':'Unrelated description','position':0,'colour':colour}).status_code==200
    assert c.get('/api/v1/products/'+p['slug']).json()['images'][0]['colour']==colour
    from uyaras.schemas import ProductInput
    body={k:v for k,v in p.items() if k in ProductInput.model_fields}
    body.update(fit='Regular',measurements=[{'size':'M','chest':100,'length':70,'shoulder':44}])
    saved=post(c,'/admin/products',body)
    assert saved['measurements'][0]['chest']==100
    body['measurements'][0]['length']=-1
    post(c,'/admin/products',body,422)


def test_shipping_progress_uses_post_discount_server_amount(setup):
    engine,client=setup;c=client('progress@example.test');quote(c,qty=3)
    estimate=post(c,'/cart/estimate',{'pin':'520001','coupon':'WELCOME10'})
    assert estimate['qualifying_subtotal']==estimate['totals']['subtotal']-estimate['totals']['discount']
    assert estimate['amount_to_free_shipping']==max(0,estimate['free_shipping_threshold']-estimate['qualifying_subtotal'])
    with Session(engine) as db,db.begin():db.get(DeliveryRule,'520001').free_over=0
    estimate=post(c,'/cart/estimate',{'pin':'520001'})
    assert estimate['amount_to_free_shipping'] is None and estimate['free_shipping_threshold'] is None and estimate['free_shipping_progress'] is None
