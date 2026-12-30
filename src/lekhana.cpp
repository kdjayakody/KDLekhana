// KDLekhana 0.1 — freestanding inference. No allocator, libc, threads or filesystem.
using Byte = unsigned char;
constexpr int Classes=372, Embedding=192;
constexpr int Weights=16*9+24*16*9+24*24*9+48*24*9+48*48*9+768*192+Classes*192;
constexpr int Bytes=4+Weights+8*(16+24+24+48+48+192+Classes);
namespace {
alignas(16) Byte data[Bytes];
float filters[Weights], input[1024], ping[32*32*16], pong[32*32*16], features[Embedding], logits[Classes];
struct Layer {
    float *w;
    float bias[Classes];
    void load(int in,int out,int &pos,int &offset) {
        const auto read=[&](int i) {
            float v;
            __builtin_memcpy(&v,data+pos+4*i,4);
            return v;
        };
        w=filters+offset;
        for(int j=0;j<out;j++) {
            float scale=read(j);
            bias[j]=read(j+out);
            for(int k=0;k<in;k++)
                w[j*in+k]=scale*(signed char)data[pos+8*out+j*in+k];
        }
        pos+=out*(8+in);
        offset+=out*in;
    }
} layers[7];
inline float relu(float a){return a>0?a:0;}
template<int N,int I,int O>
void conv(const float *src, float *dst,const Layer &l){
    for(int y=0;y<N;y++)for(int x=0;x<N;x++) {
        for(int j=0;j<O;j++) {
            float s=l.bias[j];
            for(int ky=0;ky<3;ky++){
                int iy=y+ky-1;
                if(iy<0||iy>=N)continue;
                int left=x==0?1:0, right=x==N-1?2:3;
                const float *a=src+(iy*N+x+left-1)*I;
                const float *b=l.w+((j*3+ky)*3+left)*I;
                for(int k=0;k<(right-left)*I;k++)s+=a[k]*b[k];
            }
            *dst++=relu(s);
        }
    }
}
template<int N,int C>
void pool(const float *a,float *d){
    for(int y=0;y<N;y+=2)for(int x=0;x<N;x+=2)for(int j=0;j<C;j++){
        auto p=a+(y*N+x)*C+j;
        float s=p[0];
        if(p[C]>s)s=p[C];
        if(p[N*C]>s)s=p[N*C];
        if(p[N*C+C]>s)s=p[N*C+C];
        *d++=s;
    }
}
template<int I,int O,bool R>
void linear(const float *a,float *d,const Layer &l){
    for(int j=0;j<O;j++){
        float s=l.bias[j];
        for(int k=0;k<I;k++)s+=a[k]*l.w[j*I+k];
        d[j]=R?relu(s):s;
    }
}
bool ready=false;
}
#define API extern "C" __attribute__((visibility("default")))
API int kdl_size(){return Bytes;}
API Byte *kdl_data(){return data;}
API float *kdl_input(){return input;}
API float *kdl_features(){return features;}
API int kdl_init(int len){
    ready=false;
    if(len!=Bytes||data[0]!='K'||data[1]!='D'||data[2]!='L'||data[3]!='1')return 0;
    int p=4,o=0;
    const int in[]={9,144,216,216,432,768,192},out[]={16,24,24,48,48,192,Classes};
    for(int j=0;j<7;j++)layers[j].load(in[j],out[j],p,o);
    return ready=(p==Bytes&&o==Weights);
}
API float *kdl_run(){
    if(!ready)return nullptr;
    conv<32,1,16>(input,ping,layers[0]);
    pool<32,16>(ping,pong);
    conv<16,16,24>(pong,ping,layers[1]);
    conv<16,24,24>(ping,pong,layers[2]);
    pool<16,24>(pong,ping);
    conv<8,24,48>(ping,pong,layers[3]);
    conv<8,48,48>(pong,ping,layers[4]);
    pool<8,48>(ping,pong);
    linear<768,Embedding,true>(pong,features,layers[5]);
    linear<Embedding,Classes,false>(features,logits,layers[6]);
    return logits;
}
